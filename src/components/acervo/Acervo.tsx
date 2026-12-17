import { useEffect, useState, type FormEvent } from "react";
import { collection, doc, onSnapshot, runTransaction, serverTimestamp, type DocumentData } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { MapaSemaforos } from "./MapaSemaforos";

import {GroupFields,type Group} from "./GroupFields";
import {syncGroups,renameVisual} from "./syncGroups";
import {moveSignal,changeArea,validAreaName} from "./areaOperations";
export type Signal = { key: string; id: string; endereco: string; bairro: string; subarea: string; tipo_controlador: string; latitude: string; longitude: string; grupos: Group[] };
type Area = { key: string; nome: string };
const none = "SEM SUBÁREA";
const blank = (): Signal => ({key:"",id:"",endereco:"",bairro:"",subarea:none,tipo_controlador:"",latitude:"",longitude:"",grupos:[{id:"G1",nome:""},{id:"G2",nome:""}]});
const normalize = (v: string) => v["trim"]().toUpperCase();
function readSignal(key: string, v: DocumentData): Signal {
  return {key,id:String(v["id"] ?? key),endereco:String(v["endereco"] ?? ""),bairro:String(v["bairro"] ?? ""),subarea:String(v["subarea"] ?? none),tipo_controlador:String(v["tipo_controlador"] ?? ""),latitude:String(v["latitude"] ?? ""),longitude:String(v["longitude"] ?? ""),grupos:Array.isArray(v["grupos"])?v["grupos"]:[]};
}
function coordinate(v:string, max:number) {
  if(!v["trim"]()) return "";
  const n=Number(v["replace"](",","."));
  if(!Number.isFinite(n)||Math.abs(n)>max) throw new Error("Coordenada inválida.");
  return String(n);
}
const field="w-full rounded-md border bg-background px-3 py-2";
export function Acervo({canDelete=false,canManage=false,onOpenProgramming}:{canDelete?:boolean;canManage?:boolean;onOpenProgramming?:(key:string)=>void}) {
  const [signals,setSignals]=useState<Signal[]>([]);
  const [areas,setAreas]=useState<Area[]>([]);
  const [ready,setReady]=useState(false);
  const [error,setError]=useState("");
  const [areasReady,setAreasReady]=useState(false);
  const [tab,setTab]=useState<"signals"|"areas"|"map">("signals");
  const [search,setSearch]=useState("");
  const [area,setArea]=useState("");
  const [controller,setController]=useState("");
  const [detail,setDetail]=useState<Signal|null>(null);
  const [draft,setDraft]=useState<Signal|null>(null);
  const [areaName,setAreaName]=useState<string|null>(null);
  const [areaFromDraft,setAreaFromDraft]=useState(false);
  const [busy,setBusy]=useState(false);
  const [deleteTarget,setDeleteTarget]=useState<Signal|null>(null);
  const [deleteText,setDeleteText]=useState("");
  const [managedArea,setManagedArea]=useState<string|null>(null);
  const [areaEdit,setAreaEdit]=useState<Area|null>(null);
  const [renameName,setRenameName]=useState("");
  const [areaDelete,setAreaDelete]=useState<Area|null>(null);
  const [areaConfirm,setAreaConfirm]=useState("");
  const [memberSearch,setMemberSearch]=useState("");
  const [adding,setAdding]=useState(false);
  const currentArea=areas.find(a=>a.key===managedArea);
  const [originalGroups,setOriginalGroups]=useState<Group[]>([]);
  useEffect(()=>{
    const db=firebaseClient().db;
    const a=onSnapshot(collection(db,"semaforos"),snap=>{setSignals(snap.docs.map(d=>readSignal(d.id,d.data())).sort((a,b)=>a.id.localeCompare(b.id,"pt-BR",{numeric:true})));setReady(true);setError("");},()=>{setError("Não foi possível consultar os semáforos.");setReady(false);setSignals([]);});
    const b=onSnapshot(collection(db,"subareas"),snap=>{setAreas(snap.docs.map(d=>({key:d.id,nome:String(d.data()["nome"]??"")})).sort((a,b)=>a.nome.localeCompare(b.nome)));setAreasReady(true);},()=>{setAreasReady(false);setAreas([]);});
    return ()=>{a();b();};
  },[]);
  const names=Array.from(new Set([none,...areas.map(a=>a.nome),...signals.map(s=>s.subarea),...(draft?[draft.subarea]:[])])).sort();
  const controllers=Array.from(new Set(signals.map(s=>s.tipo_controlador).filter(Boolean))).sort();
  const visible=signals.filter(s=>(!area||s.subarea===area)&&(!controller||s.tipo_controlador===controller)&&[s.id,s.endereco,s.bairro,s.subarea].join(" ").toLowerCase().includes(search.toLowerCase()));
  function change<K extends keyof Signal>(k:K,v:Signal[K]){setDraft(d=>d?{...d,[k]:v}:null);}
  function openDraft(signal:Signal){
    if(!canManage)return;
    setOriginalGroups(signal.key?structuredClone(signal.grupos):[]);
    setDraft({...signal,grupos:structuredClone(signal.grupos)});
  }
  async function save(e:FormEvent){
    e.preventDefault(); if(!canManage||!draft||busy)return;
    const d=draft;
    setBusy(true);
    try {
      if(!/^\d+(?:_\d+)?$/.test(d.id.trim())||!d.endereco.trim()||!d.tipo_controlador.trim()) throw new Error("Informe número, endereço e controlador válidos.");
      if(!d.grupos.length||d.grupos.some(g=>!String(g.nome??"").trim())||new Set(d.grupos.map(g=>g.id)).size!==d.grupos.length) throw new Error("Preencha todos os grupos.");
      const db=firebaseClient().db;
      const key=d.key||"S"+d.id.trim();
      const ref=doc(db,"semaforos",key), prog=doc(db,"programacao",key);
      const grupos=d.grupos.map(g=>({...g,id:g.id,nome:normalize(g.nome)}));
      const data={endereco:normalize(d.endereco),bairro:normalize(d.bairro),subarea:d.subarea,tipo_controlador:normalize(d.tipo_controlador),latitude:coordinate(d.latitude,90),longitude:coordinate(d.longitude,180)};
      await runTransaction(db,async tx=>{
        const current=await tx.get(ref); const programming=await tx.get(prog);
        if(d.key){
          if(!current.exists())throw new Error("Registro não encontrado.");
          const currentGroups=current.data()["grupos"]??[];
          if(JSON.stringify(currentGroups)!==JSON.stringify(originalGroups))throw new Error("Os grupos foram alterados por outro usuário. Reabra o cadastro.");
          const changed=JSON.stringify(grupos)!==JSON.stringify(currentGroups);
          const visualUpdates=changed?Object.fromEntries(Object.entries(current.data()).filter(([k])=>k==="posicoesVisuais"||k.startsWith("posicoesVisuais_")).map(([k,v])=>[k,renameVisual(v,grupos)])):{};
          tx.update(ref,{...data,grupos,...visualUpdates});
          if(programming.exists()){
            const saved=programming.data();
            tx.update(prog,changed?syncGroups(saved,grupos,d.subarea,"ATUALIZAÇÃO DE GRUPOS NO ACERVO"):{subarea:d.subarea});
          }else if(changed){
            tx.set(prog,{semaforo_id:key,grupos,planos:[],subarea:d.subarea,ultima_atualizacao:serverTimestamp()});
          }
        }else{
          if(current.exists()||programming.exists())throw new Error("Número já cadastrado ou programação existente.");
          if(signals.some(s=>s.id.replace(/^0+/,"")===d.id.trim().replace(/^0+/,"")))throw new Error("Número já cadastrado.");
          tx.set(ref,{...data,id:d.id.trim(),grupos,data_cadastro:serverTimestamp()});
          tx.set(prog,{semaforo_id:key,grupos,planos:[],subarea:d.subarea,ultima_atualizacao:serverTimestamp()});
        }
      });
      toast.success("Semáforo salvo.");setDraft(null);setDetail(null);
    }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível salvar.");}finally{setBusy(false);}
  }
  async function deleteSignal(){
    if(!canManage||!deleteTarget||busy||!canDelete||deleteText.trim()!==deleteTarget.id)return;
    const target=deleteTarget;
    setBusy(true);
    try{
      const {db,auth}=firebaseClient();
      const user=auth.currentUser;
      if(!user)throw new Error("Sessão encerrada.");
      const ref=doc(db,"semaforos",target.key), prog=doc(db,"programacao",target.key);
      await runTransaction(db,async tx=>{
        const profile=await tx.get(doc(db,"usuarios",user.uid));
        const current=await tx.get(ref);
        const programming=await tx.get(prog);
        const u=profile.data();
        if(!u||String(u["status"]??"ATIVO").toUpperCase()!=="ATIVO"||!["admin","administrador"].includes(String(u["perfil"]).trim().toLowerCase()))throw new Error("Perfil sem autorização para excluir semáforos.");
        if(!current.exists())throw new Error("Semáforo não encontrado.");
        if(String(current.data()["id"]??target.key)!==target.id||String(current.data()["endereco"]??"")!==target.endereco)throw new Error("O cadastro mudou. Reabra os detalhes antes de excluir.");
        tx.delete(ref);
        if(programming.exists())tx.delete(prog);
      });
      setDeleteTarget(null);setDeleteText("");setDetail(null);
      toast.success("Semáforo e programação correspondente excluídos.");
    }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível excluir o semáforo.");}
    finally{setBusy(false);}
  }
  async function createArea(e:FormEvent){
    e.preventDefault();if(!canManage||busy||areaName===null)return;
    const nome=normalize(areaName);
    if(!validAreaName(nome)||areas.some(a=>normalize(a.nome)===nome)){toast.error("Nome inválido ou já cadastrado.");return;}
    setBusy(true);
    try{
      const db=firebaseClient().db;const ref=doc(db,"subareas","web_"+encodeURIComponent(nome));
      await runTransaction(db,async tx=>{if((await tx.get(ref)).exists())throw new Error("Subárea já cadastrada.");tx.set(ref,{nome});});
      if(areaFromDraft){setDraft(d=>d?{...d,subarea:nome}:null);}
      setAreaName(null);setAreaFromDraft(false);toast.success("Subárea cadastrada.");
    }catch(e){toast.error(e instanceof Error?e.message:"Erro ao salvar.");}finally{setBusy(false);}
  }
  async function manageLink(s:Signal,remove:boolean){
    if(!canManage||!currentArea||busy)return;
    const target=currentArea;
    if(!window.confirm(remove?"Desvincular "+s.id+"? O semáforo e seus planos serão preservados.":"Vincular "+s.id+" a "+target.nome+"? Subárea atual: "+s.subarea))return;
    setBusy(true);try{await moveSignal(s,target,remove);toast.success(remove?"Semáforo desvinculado.":"Semáforo vinculado.");}catch(e){toast.error(e instanceof Error?e.message:"Não foi possível alterar o vínculo.");}finally{setBusy(false);}
  }
  async function saveAreaChange(remove:boolean){
    const target=remove?areaDelete:areaEdit;if(!canManage||busy||!target||!ready||!areasReady)return;
    if(remove&&areaConfirm.trim()!==target.nome)return;
    if(!remove&&!validAreaName(renameName)){toast.error("Informe um nome válido.");return;}
    setBusy(true);
    try{await changeArea(target,remove?null:renameName);if(area===target.nome)setArea(remove?none:normalize(renameName));setAreaEdit(null);setAreaDelete(null);setAreaConfirm("");if(remove)setManagedArea(null);toast.success(remove?"Subárea excluída. Semáforos preservados.":"Subárea renomeada e vínculos atualizados.");}catch(e){toast.error(e instanceof Error?e.message:"Não foi possível alterar a subárea.");}finally{setBusy(false);}
  }
  function openArea(a:Area){setManagedArea(a.key);setAdding(false);setMemberSearch("");}
  return <section className="space-y-4">
    <div className="grid grid-cols-2 gap-3"><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Semáforos</p><strong className="text-2xl">{ready?signals.length:"—"}</strong></div><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Subáreas</p><strong className="text-2xl">{areasReady?areas.length:"—"}</strong></div></div>
    <div className="flex flex-wrap gap-2"><Button variant={tab==="signals"?"default":"outline"} onClick={()=>{setTab("signals");setSearch("");}}>Semáforos</Button><Button variant={tab==="areas"?"default":"outline"} onClick={()=>{setTab("areas");setSearch("");}}>Subáreas</Button><Button variant={tab==="map"?"default":"outline"} onClick={()=>{setTab("map");setSearch("");setController("");}}>Mapa</Button><div className="flex-1"/>{canManage&&<Button disabled={!ready||!areasReady} onClick={()=>{if(tab==="areas"){setAreaFromDraft(false);setAreaName("");}else openDraft(blank());}}>{tab==="areas"?"+ Nova subárea":"+ Novo semáforo"}</Button>}</div>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    {!areasReady&&<p className="text-sm">Subáreas ainda não disponíveis. Confira a conexão e as permissões.</p>}
    <div className="rounded-xl border bg-card p-4 space-y-3">
    <input className={field} aria-label="Pesquisar" placeholder={tab==="areas"?"NOME DA SUBÁREA":"NÚMERO, ENDEREÇO, BAIRRO OU SUBÁREA"} value={search} onChange={e=>setSearch(e.target.value.toUpperCase())}/>
    {tab!=="areas"?<>
      <div className="grid gap-2 sm:grid-cols-2"><select aria-label="Filtrar subárea" className={field} value={area} onChange={e=>setArea(e.target.value)}><option value="">Todas as subáreas</option>{names.map(n=><option key={n}>{n}</option>)}</select><select aria-label="Filtrar controlador" className={field} value={controller} onChange={e=>setController(e.target.value)}><option value="">Todos os controladores</option>{controllers.map(n=><option key={n}>{n}</option>)}</select></div>
      {tab==="map"?<MapaSemaforos signals={visible} onSelect={setDetail}/>:<div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr>{["Semáforo","Endereço","Bairro","Subárea","Controlador","Ações"].map(h=><th key={h} className="p-2 border-b">{h}</th>)}</tr></thead><tbody>{visible.map(s=><tr key={s.key} className="border-b"><td className="p-2 font-semibold">{s.id}</td><td className="p-2">{s.endereco}</td><td className="p-2">{s.bairro}</td><td className="p-2">{s.subarea}</td><td className="p-2">{s.tipo_controlador}</td><td className="p-2"><Button size="sm" variant="outline" onClick={()=>setDetail(s)}>Detalhes</Button></td></tr>)}</tbody></table></div>}<p className="text-sm">{ready?visible.length+" registro(s)":"Carregando..."}</p>
    </>:<div className="space-y-2">{areas.filter(a=>[a.nome,...signals.filter(s=>s.subarea===a.nome).map(s=>s.id+" "+s.endereco)].join(" ").toLowerCase().includes(search.toLowerCase())).map(a=><div key={a.key} className="flex items-center justify-between gap-3 border rounded-lg p-3"><div><strong>{a.nome}</strong><p className="text-sm text-muted-foreground">{signals.filter(s=>s.subarea===a.nome).length} semáforo(s)</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>openArea(a)}>{canManage?"Gerenciar":"Ver semáforos"}</Button><Button variant="outline" onClick={()=>{setArea(a.nome);setController("");setSearch("");setTab("map");}}>Mapa</Button>{canManage&&<><Button variant="outline" disabled={busy||!ready||!areasReady} onClick={()=>{setAreaEdit(a);setRenameName(a.nome);}}>Editar</Button><Button variant="destructive" disabled={busy||!ready||!areasReady} onClick={()=>{setAreaDelete(a);setAreaConfirm("");}}>Excluir</Button></>}</div></div>)}</div>}
    </div>
    <Dialog open={!!currentArea&&!areaEdit&&!areaDelete} onOpenChange={v=>{if(!v&&!busy)setManagedArea(null);}}><DialogContent className="w-[96vw] max-w-[1050px] max-h-[92vh] overflow-y-auto"><DialogTitle>SUBÁREA — {currentArea?.nome}</DialogTitle><DialogDescription>Semáforos vinculados ao cadastro compartilhado.</DialogDescription>{currentArea&&<div className="space-y-3"><div className="flex flex-wrap items-center gap-2"><strong className="flex-1">{signals.filter(s=>s.subarea===currentArea.nome).length} semáforo(s) vinculado(s)</strong><Button variant="outline" disabled={busy} onClick={()=>{setArea(currentArea.nome);setController("");setSearch("");setTab("map");setManagedArea(null);}}>Ver no mapa</Button>{canManage&&<Button disabled={busy} onClick={()=>{setAdding(v=>!v);setMemberSearch("");}}>{adding?"Ver vinculados":"+ Adicionar semáforo"}</Button>}</div><input className={field} aria-label="Pesquisar semáforo da subárea" placeholder="NÚMERO OU ENDEREÇO" value={memberSearch} onChange={e=>setMemberSearch(e.target.value.toUpperCase())}/>{adding&&<p className="text-sm text-muted-foreground">Ao adicionar um semáforo de outra subárea, o vínculo anterior será substituído após confirmação.</p>}<div className="divide-y">{signals.filter(s=>(adding?s.subarea!==currentArea.nome:s.subarea===currentArea.nome)&&[s.id,s.endereco,s.subarea].join(" ").toUpperCase().includes(memberSearch)).map(s=><div key={s.key} className="flex flex-wrap items-center gap-2 py-3"><div className="flex-1 min-w-40"><strong>{s.id} — {s.endereco}</strong><p className="text-xs text-muted-foreground">{adding?s.subarea:s.tipo_controlador}</p></div>{onOpenProgramming&&<Button variant="outline" size="sm" disabled={busy} onClick={()=>onOpenProgramming(s.key)}>Programação</Button>}{canManage&&<Button size="sm" variant={adding?"default":"destructive"} disabled={busy} onClick={()=>manageLink(s,!adding)}>{adding?"Adicionar":"Desvincular"}</Button>}</div>)}</div>{!signals.some(s=>(adding?s.subarea!==currentArea.nome:s.subarea===currentArea.nome)&&[s.id,s.endereco,s.subarea].join(" ").toUpperCase().includes(memberSearch))&&<p className="text-sm text-muted-foreground">Nenhum semáforo encontrado.</p>}</div>}</DialogContent></Dialog>
    <Dialog open={!!areaEdit} onOpenChange={v=>{if(!v&&!busy)setAreaEdit(null);}}><DialogContent><DialogTitle>Renomear subárea</DialogTitle><DialogDescription>Os vínculos existentes serão atualizados sem modificar planos ou tempos.</DialogDescription><form className="space-y-3" onSubmit={e=>{e.preventDefault();void saveAreaChange(false);}}><label className="block text-sm">Novo nome<input className={field} required disabled={busy} value={renameName} onChange={e=>setRenameName(e.target.value.toUpperCase())}/></label><Button type="submit" disabled={busy||!validAreaName(renameName)}>{busy?"Salvando...":"Salvar"}</Button></form></DialogContent></Dialog>
    <Dialog open={!!areaDelete} onOpenChange={v=>{if(!v&&!busy)setAreaDelete(null);}}><DialogContent><DialogTitle>Excluir subárea — {areaDelete?.nome}</DialogTitle><DialogDescription>Somente a subárea será excluída. Os semáforos vinculados ficarão como SEM SUBÁREA; seus planos, grupos e posições serão preservados.</DialogDescription><label className="block text-sm">Digite o nome da subárea para confirmar<input className={field} disabled={busy} value={areaConfirm} onChange={e=>setAreaConfirm(e.target.value.toUpperCase())}/></label><div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>setAreaDelete(null)}>Cancelar</Button><Button variant="destructive" disabled={busy||areaConfirm.trim()!==areaDelete?.nome} onClick={()=>saveAreaChange(true)}>{busy?"Excluindo...":"Excluir subárea"}</Button></div></DialogContent></Dialog>
    <Dialog open={!!detail&&!draft&&!deleteTarget} onOpenChange={v=>{if(!v&&!busy)setDetail(null);}}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>Semáforo {detail?.id}</DialogTitle><DialogDescription>Detalhes do cruzamento</DialogDescription>{detail&&<div className="space-y-2 text-sm"><p><b>Endereço:</b> {detail.endereco}</p><p><b>Bairro:</b> {detail.bairro}</p><p><b>Subárea:</b> {detail.subarea}</p><p><b>Controlador:</b> {detail.tipo_controlador}</p><p><b>Coordenadas:</b> {detail.latitude}, {detail.longitude}</p><div className="space-y-1"><p className="font-bold">Grupos ({detail.grupos.length}):</p>{detail.grupos.length?<ul className="space-y-1 rounded-md border bg-background/50 p-2">{detail.grupos.map((g,i)=><li key={g.id+"-"+i} className="flex items-start gap-2"><span className="shrink-0 font-semibold text-primary">{g.id}</span><span>— {g.nome}</span></li>)}</ul>:<p className="text-muted-foreground">Não cadastrados</p>}</div>{detail.latitude&&detail.longitude&&Number.isFinite(Number(detail.latitude))&&Number.isFinite(Number(detail.longitude))&&<a className="underline block" target="_blank" rel="noreferrer" href={"https://www.openstreetmap.org/?mlat="+encodeURIComponent(detail.latitude)+"&mlon="+encodeURIComponent(detail.longitude)+"#map=18/"+encodeURIComponent(detail.latitude)+"/"+encodeURIComponent(detail.longitude)}>Ver localização no mapa</a>}<div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">{onOpenProgramming&&<Button variant="outline" disabled={busy} onClick={()=>onOpenProgramming(detail.key)}>Programação</Button>}{canManage&&<Button disabled={!areasReady||busy} onClick={()=>openDraft(detail)}>Editar cadastro</Button>}{canManage&&canDelete&&<Button variant="destructive" disabled={busy} onClick={()=>{setDeleteText("");setDeleteTarget(detail);}}>Excluir semáforo</Button>}</div></div>}</DialogContent></Dialog>
    <Dialog open={!!deleteTarget} onOpenChange={v=>{if(!v&&!busy){setDeleteTarget(null);setDeleteText("");}}}><DialogContent><DialogTitle className="text-red-700">Excluir semáforo {deleteTarget?.id}?</DialogTitle><DialogDescription>Esta ação é definitiva e afeta também o aplicativo Flutter, pois ambos usam o mesmo Firebase.</DialogDescription>{deleteTarget&&<div className="space-y-3"><p className="text-sm font-semibold">{deleteTarget.endereco}</p><p className="text-sm">Serão excluídos o cadastro, os grupos, as configurações visuais contidas no cadastro e a programação correspondente, incluindo planos e agendamentos. A subárea não será excluída.</p><label className="block text-sm">Digite o número <strong>{deleteTarget.id}</strong> para confirmar<input className={field} value={deleteText} disabled={busy} autoComplete="off" onChange={e=>setDeleteText(e.target.value.toUpperCase())}/></label><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={busy} onClick={()=>{setDeleteTarget(null);setDeleteText("");}}>Cancelar</Button><Button variant="destructive" disabled={busy||deleteText.trim()!==deleteTarget.id} onClick={deleteSignal}>{busy?"Excluindo...":"Excluir definitivamente"}</Button></div></div>}</DialogContent></Dialog>
    <Dialog open={!!draft&&areaName===null} onOpenChange={v=>{if(!v&&!busy&&areaName===null)setDraft(null);}}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>{draft?.key?"Editar semáforo":"Novo semáforo"}</DialogTitle><DialogDescription>Campos compatíveis com o aplicativo Flutter.</DialogDescription>{draft&&<form onSubmit={save} className="space-y-3">{([["id","Número"],["endereco","Endereço"],["bairro","Bairro"],["tipo_controlador","Controlador"],["latitude","Latitude (com sinal)"],["longitude","Longitude (com sinal)"]] as const).map(([k,label])=><label key={k} className="block text-sm">{label}<input className={field} value={draft[k]} disabled={busy||(k==="id"&&!!draft.key)} onChange={e=>change(k,e.target.value.toUpperCase())} required={["id","endereco","tipo_controlador"].includes(k)} list={k==="tipo_controlador"?"controladores":undefined}/></label>)}<datalist id="controladores">{controllers.map(c=><option key={c} value={c}/>)}</datalist><div className="flex flex-wrap items-end gap-2"><label className="flex-1 min-w-40 text-sm">Subárea<select className={field} value={draft.subarea} disabled={busy} onChange={e=>change("subarea",e.target.value)}>{names.map(n=><option key={n}>{n}</option>)}</select></label><Button type="button" variant="outline" disabled={busy} onClick={()=>{setAreaFromDraft(true);setAreaName("");}}>+ Nova subárea</Button></div><GroupFields key={draft.key||"novo"} groups={draft.grupos} originalGroups={originalGroups} busy={busy} existing={!!draft.key} onChange={v=>change("grupos",v)}/><Button type="submit" disabled={busy}>{busy?"Salvando...":"Salvar"}</Button></form>}</DialogContent></Dialog>
    <Dialog open={areaName!==null} onOpenChange={v=>{if(!v&&!busy){setAreaName(null);setAreaFromDraft(false);}}}><DialogContent><DialogTitle>Nova subárea</DialogTitle><DialogDescription>Cadastre o nome da subárea.</DialogDescription><form className="space-y-3" onSubmit={createArea}><label className="block">Nome<input className={field} required disabled={busy} value={areaName??""} onChange={e=>setAreaName(e.target.value.toUpperCase())}/></label><Button disabled={busy} type="submit">Salvar</Button></form></DialogContent></Dialog>
  </section>;
}
