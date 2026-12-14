import { useEffect, useState, type FormEvent } from "react";
import { collection, doc, onSnapshot, runTransaction, serverTimestamp, type DocumentData } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { MapaSemaforos } from "./MapaSemaforos";

type Group = { id: string; nome: string };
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
export function Acervo({canDelete=false}:{canDelete?:boolean}) {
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
  const [groupCount,setGroupCount]=useState("2");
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
    setOriginalGroups(signal.key?structuredClone(signal.grupos):[]);
    setGroupCount(String(signal.grupos.length));
    setDraft({...signal,grupos:structuredClone(signal.grupos)});
  }
  function resizeGroups(count:number){
    if(!draft)return;
    if(!Number.isInteger(count)||count<1||count>Math.max(100,originalGroups.length)){toast.error("Informe uma quantidade válida de grupos.");return;}
    if(count<originalGroups.length){toast.error("Não é possível remover grupos existentes pelo contador. Preserve os vínculos da programação.");return;}
    if(count<draft.grupos.length&&!window.confirm("Remover os últimos grupos ainda não cadastrados?"))return;
    const groups=draft.grupos.slice(0,count);
    const used=new Set([...originalGroups,...groups].map(g=>g.id));
    while(groups.length<count){
      let n=1;while(used.has("G"+n))n++;
      const id="G"+n;used.add(id);groups.push({id,nome:""});
    }
    change("grupos",groups);setGroupCount(String(count));
  }
  async function save(e:FormEvent){
    e.preventDefault(); if(!draft||busy)return;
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
          tx.update(ref,{...data,grupos});
          if(programming.exists()){
            const saved=programming.data();
            const plans=Array.isArray(saved["planos"])?saved["planos"]:[];
            const names=new Map(grupos.map(g=>[g.id,g.nome]));
            const updatedPlans=plans.map(plan=>{
              if(plan.type==="special"||["PISCANTE","APAGADO"].includes(String(plan.planId).toUpperCase()))return plan;
              const rows=Array.isArray(plan.groups)?plan.groups:[];
              const next=rows.map((g:Record<string,unknown>)=>names.has(String(g["id"]))?{...g,name:names.get(String(g["id"])),phase:names.get(String(g["id"]))}:g);
              // New groups remain inactive until their times are explicitly configured.
              for(const g of grupos)if(!next["some"]((r:Record<string,unknown>)=>String(r["id"])===g.id))next.push({id:g.id,name:g.nome,phase:g.nome,stage:1,start:0,verde:0,vmPiscante:0,yellow:0,allRed:0});
              return {...plan,groups:next};
            });
            tx.update(prog,changed?{subarea:d.subarea,grupos,planos:updatedPlans,ultima_atualizacao:serverTimestamp(),motivo_edicao:"ATUALIZAÇÃO DE GRUPOS NO ACERVO",usuario_edicao:firebaseClient().auth.currentUser?.email??"USUÁRIO AUTENTICADO",usuario_edicao_uid:firebaseClient().auth.currentUser?.uid??""}:{subarea:d.subarea});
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
    if(!deleteTarget||busy||!canDelete||deleteText.trim()!==deleteTarget.id)return;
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
        if(!u||String(u["status"]??"ATIVO").toUpperCase()!=="ATIVO"||!["admin","administrador","desenvolvedor","operador"].includes(String(u["perfil"]).trim().toLowerCase()))throw new Error("Perfil sem autorização para excluir semáforos.");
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
    e.preventDefault();if(busy||areaName===null)return;
    const nome=normalize(areaName);
    if(!nome||nome===none||areas.some(a=>normalize(a.nome)===nome)){toast.error("Nome inválido ou já cadastrado.");return;}
    setBusy(true);
    try{
      const db=firebaseClient().db;const ref=doc(db,"subareas","web_"+encodeURIComponent(nome));
      await runTransaction(db,async tx=>{if((await tx.get(ref)).exists())throw new Error("Subárea já cadastrada.");tx.set(ref,{nome});});
      if(areaFromDraft){setDraft(d=>d?{...d,subarea:nome}:null);}
      setAreaName(null);setAreaFromDraft(false);toast.success("Subárea cadastrada.");
    }catch(e){toast.error(e instanceof Error?e.message:"Erro ao salvar.");}finally{setBusy(false);}
  }
  return <section className="space-y-4">
    <div className="grid grid-cols-2 gap-3"><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Semáforos</p><strong className="text-2xl">{ready?signals.length:"—"}</strong></div><div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">Subáreas</p><strong className="text-2xl">{areasReady?areas.length:"—"}</strong></div></div>
    <div className="flex flex-wrap gap-2"><Button variant={tab==="signals"?"default":"outline"} onClick={()=>{setTab("signals");setSearch("");}}>Semáforos</Button><Button variant={tab==="areas"?"default":"outline"} onClick={()=>{setTab("areas");setSearch("");}}>Subáreas</Button><Button variant={tab==="map"?"default":"outline"} onClick={()=>{setTab("map");setSearch("");setController("");}}>Mapa</Button><div className="flex-1"/><Button disabled={!ready||!areasReady} onClick={()=>{if(tab==="areas"){setAreaFromDraft(false);setAreaName("");}else openDraft(blank());}}>{tab==="areas"?"+ Nova subárea":"+ Novo semáforo"}</Button></div>
    {error&&<p role="alert" className="text-red-700">{error}</p>}
    {!areasReady&&<p className="text-sm">Subáreas ainda não disponíveis. Confira a conexão e as permissões.</p>}
    <div className="rounded-xl border bg-card p-4 space-y-3">
    <input className={field} aria-label="Pesquisar" placeholder={tab==="areas"?"NOME DA SUBÁREA":"NÚMERO, ENDEREÇO, BAIRRO OU SUBÁREA"} value={search} onChange={e=>setSearch(e.target.value.toUpperCase())}/>
    {tab!=="areas"?<>
      <div className="grid gap-2 sm:grid-cols-2"><select aria-label="Filtrar subárea" className={field} value={area} onChange={e=>setArea(e.target.value)}><option value="">Todas as subáreas</option>{names.map(n=><option key={n}>{n}</option>)}</select><select aria-label="Filtrar controlador" className={field} value={controller} onChange={e=>setController(e.target.value)}><option value="">Todos os controladores</option>{controllers.map(n=><option key={n}>{n}</option>)}</select></div>
      {tab==="map"?<MapaSemaforos signals={visible} onSelect={setDetail}/>:<div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr>{["Semáforo","Endereço","Bairro","Subárea","Controlador","Ações"].map(h=><th key={h} className="p-2 border-b">{h}</th>)}</tr></thead><tbody>{visible.map(s=><tr key={s.key} className="border-b"><td className="p-2 font-semibold">{s.id}</td><td className="p-2">{s.endereco}</td><td className="p-2">{s.bairro}</td><td className="p-2">{s.subarea}</td><td className="p-2">{s.tipo_controlador}</td><td className="p-2"><Button size="sm" variant="outline" onClick={()=>setDetail(s)}>Detalhes</Button></td></tr>)}</tbody></table></div>}<p className="text-sm">{ready?visible.length+" registro(s)":"Carregando..."}</p>
    </>:<div className="space-y-2">{areas.filter(a=>a.nome.toLowerCase().includes(search.toLowerCase())).map(a=><div key={a.key} className="flex items-center justify-between gap-3 border rounded-lg p-3"><div><strong>{a.nome}</strong><p className="text-sm text-muted-foreground">{signals.filter(s=>s.subarea===a.nome).length} semáforo(s)</p></div><Button variant="outline" onClick={()=>{setArea(a.nome);setController("");setSearch("");setTab("signals");}}>Ver semáforos</Button></div>)}</div>}
    </div>
    <Dialog open={!!detail&&!draft&&!deleteTarget} onOpenChange={v=>{if(!v&&!busy)setDetail(null);}}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>Semáforo {detail?.id}</DialogTitle><DialogDescription>Detalhes do cruzamento</DialogDescription>{detail&&<div className="space-y-2 text-sm"><p><b>Endereço:</b> {detail.endereco}</p><p><b>Bairro:</b> {detail.bairro}</p><p><b>Subárea:</b> {detail.subarea}</p><p><b>Controlador:</b> {detail.tipo_controlador}</p><p><b>Coordenadas:</b> {detail.latitude}, {detail.longitude}</p><div className="space-y-1"><p className="font-bold">Grupos ({detail.grupos.length}):</p>{detail.grupos.length?<ul className="space-y-1 rounded-md border bg-background/50 p-2">{detail.grupos.map((g,i)=><li key={g.id+"-"+i} className="flex items-start gap-2"><span className="shrink-0 font-semibold text-primary">{g.id}</span><span>— {g.nome}</span></li>)}</ul>:<p className="text-muted-foreground">Não cadastrados</p>}</div>{detail.latitude&&detail.longitude&&Number.isFinite(Number(detail.latitude))&&Number.isFinite(Number(detail.longitude))&&<a className="underline block" target="_blank" rel="noreferrer" href={"https://www.openstreetmap.org/?mlat="+encodeURIComponent(detail.latitude)+"&mlon="+encodeURIComponent(detail.longitude)+"#map=18/"+encodeURIComponent(detail.latitude)+"/"+encodeURIComponent(detail.longitude)}>Ver localização no mapa</a>}<div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"><Button disabled={!areasReady||busy} onClick={()=>openDraft(detail)}>Editar cadastro</Button>{canDelete&&<Button variant="destructive" disabled={busy} onClick={()=>{setDeleteText("");setDeleteTarget(detail);}}>Excluir semáforo</Button>}</div></div>}</DialogContent></Dialog>
    <Dialog open={!!deleteTarget} onOpenChange={v=>{if(!v&&!busy){setDeleteTarget(null);setDeleteText("");}}}><DialogContent><DialogTitle className="text-red-700">Excluir semáforo {deleteTarget?.id}?</DialogTitle><DialogDescription>Esta ação é definitiva e afeta também o aplicativo Flutter, pois ambos usam o mesmo Firebase.</DialogDescription>{deleteTarget&&<div className="space-y-3"><p className="text-sm font-semibold">{deleteTarget.endereco}</p><p className="text-sm">Serão excluídos o cadastro, os grupos, as configurações visuais contidas no cadastro e a programação correspondente, incluindo planos e agendamentos. A subárea não será excluída.</p><label className="block text-sm">Digite o número <strong>{deleteTarget.id}</strong> para confirmar<input className={field} value={deleteText} disabled={busy} autoComplete="off" onChange={e=>setDeleteText(e.target.value.toUpperCase())}/></label><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={busy} onClick={()=>{setDeleteTarget(null);setDeleteText("");}}>Cancelar</Button><Button variant="destructive" disabled={busy||deleteText.trim()!==deleteTarget.id} onClick={deleteSignal}>{busy?"Excluindo...":"Excluir definitivamente"}</Button></div></div>}</DialogContent></Dialog>
    <Dialog open={!!draft&&areaName===null} onOpenChange={v=>{if(!v&&!busy&&areaName===null)setDraft(null);}}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>{draft?.key?"Editar semáforo":"Novo semáforo"}</DialogTitle><DialogDescription>Campos compatíveis com o aplicativo Flutter.</DialogDescription>{draft&&<form onSubmit={save} className="space-y-3">{([["id","Número"],["endereco","Endereço"],["bairro","Bairro"],["tipo_controlador","Controlador"],["latitude","Latitude (com sinal)"],["longitude","Longitude (com sinal)"]] as const).map(([k,label])=><label key={k} className="block text-sm">{label}<input className={field} value={draft[k]} disabled={busy||(k==="id"&&!!draft.key)} onChange={e=>change(k,e.target.value.toUpperCase())} required={["id","endereco","tipo_controlador"].includes(k)} list={k==="tipo_controlador"?"controladores":undefined}/></label>)}<datalist id="controladores">{controllers.map(c=><option key={c} value={c}/>)}</datalist><div className="flex flex-wrap items-end gap-2"><label className="flex-1 min-w-40 text-sm">Subárea<select className={field} value={draft.subarea} disabled={busy} onChange={e=>change("subarea",e.target.value)}>{names.map(n=><option key={n}>{n}</option>)}</select></label><Button type="button" variant="outline" disabled={busy} onClick={()=>{setAreaFromDraft(true);setAreaName("");}}>+ Nova subárea</Button></div><div className="border-t pt-4 space-y-3"><div className="flex items-center justify-between"><h3 className="font-semibold">Grupos semafóricos</h3><span className="text-xs text-muted-foreground">{draft.grupos.length} grupo(s)</span></div><div className="flex flex-wrap gap-2 items-end"><label className="flex-1 text-sm">Quantidade de grupos<input type="number" min={Math.max(1,originalGroups.length)} max={Math.max(100,originalGroups.length)} step={1} className={field} value={groupCount} disabled={busy} onChange={e=>setGroupCount(e.target.value)}/></label><Button type="button" variant="outline" disabled={busy} onClick={()=>resizeGroups(Number(groupCount))}>Definir quantidade</Button></div>{draft.grupos.map((g,i)=><label key={g.id} className="block text-sm font-medium">{g.id} — Nome da rua ou movimento<input required className={field} disabled={busy} placeholder="Ex.: AV. PRINCIPAL" value={g.nome??""} onChange={e=>change("grupos",draft.grupos.map((x,j)=>j===i?{...x,nome:e.target.value.toUpperCase()}:x))}/></label>)}<div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={busy||draft.grupos.length>=Math.max(100,originalGroups.length)} onClick={()=>resizeGroups(draft.grupos.length+1)}>+ Adicionar grupo</Button><Button type="button" variant="outline" disabled={busy||draft.grupos.length<=Math.max(1,originalGroups.length)} onClick={()=>resizeGroups(draft.grupos.length-1)}>Remover último novo grupo</Button></div>{draft.key&&<p className="text-xs text-muted-foreground">Os identificadores existentes são preservados. Novos grupos são incluídos nos planos normais com tempos zerados; configure e revise a programação antes de usar em operação.</p>}</div><Button type="submit" disabled={busy}>{busy?"Salvando...":"Salvar"}</Button></form>}</DialogContent></Dialog>
    <Dialog open={areaName!==null} onOpenChange={v=>{if(!v&&!busy){setAreaName(null);setAreaFromDraft(false);}}}><DialogContent><DialogTitle>Nova subárea</DialogTitle><DialogDescription>Cadastre o nome da subárea.</DialogDescription><form className="space-y-3" onSubmit={createArea}><label className="block">Nome<input className={field} required disabled={busy} value={areaName??""} onChange={e=>setAreaName(e.target.value.toUpperCase())}/></label><Button disabled={busy} type="submit">Salvar</Button></form></DialogContent></Dialog>
  </section>;
}
