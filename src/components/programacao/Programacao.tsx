import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, runTransaction, type Timestamp } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { EditorProgramacao } from "./EditorProgramacao";
import {Historico} from "./Historico";
import { AgendaSemanal } from "./AgendaSemanal";
import { exportarFicha } from "./exportarFicha";
import { toast } from "sonner";
import { Dialog,DialogContent,DialogTitle,DialogDescription } from "@/components/ui/dialog";
import { MapaMovimentos,type VisualConfig } from "../simulador/MapaMovimentos";
import { canonical } from "./validation";
import {GroupFields,type Group} from "../acervo/GroupFields";
import {syncGroups,renameVisual} from "../acervo/syncGroups";
import { segmentosDiagrama, tempos, ordenarPlanos, faixasEstagios, type Grupo, type Plano, type FaseDiagrama } from "./model";

type Semaforo={key:string;id:string;endereco:string;subarea:string;grupos:Grupo[];latitude:string;longitude:string;visual:import("../simulador/MapaMovimentos").VisualConfig;legacy:Record<string,import("../simulador/MapaMovimentos").VisualConfig>};
export type Evento={hora:string;nomePlano:string};
export type Dados={grupos?:Grupo[];planos?:Plano[];agendamento?:Record<string,Evento[]>;observacoes?:string;ultima_atualizacao?:Timestamp;motivo_edicao?:string;usuario_edicao?:string;subarea?:string};
const cor:Record<FaseDiagrama,string>={verde:"#00a651",piscante:"#ef4444",amarelo:"#ffc000",vermelho:"#ef4444",geral:"#991b1b",apagado:"#64748b"};
const phaseLabel:Record<FaseDiagrama,string>={verde:"Verde",piscante:"Vermelho piscante",amarelo:"Amarelo",vermelho:"Vermelho",geral:"Vermelho geral",apagado:"Apagado"};
function phaseFill(f:FaseDiagrama){
  return f==="piscante"?"repeating-linear-gradient(135deg,#ef4444 0 3px,#fff 3px 6px)":cor[f];
}
function nomeGrupo(g:Grupo,grupos:Grupo[]){
  const global=grupos.find(x=>x.id===g.id);
  return [g.id,global?.nome||global?.name||g.nome||g.name||g.phase].filter(Boolean).join(" — ");
}
const field="w-full rounded-md border bg-background px-3 py-2";
const titulo=(p:Plano)=>p.type==="special"?p.planId:"Plano "+p.planId;
export function Diagrama({plan,grupos}:{plan:Plano;grupos:Grupo[]}){
  const tc=plan.tc??120;
  if(plan.type==="special")return <div className="rounded-lg border p-5 text-center font-semibold">{plan.planId} — modo especial</div>;
  if(!Number.isSafeInteger(tc)||tc<=0||tc>3600)return <p role="alert">Ciclo inválido ou fora do limite de visualização.</p>;
  const major=Math.max(10,Math.ceil(tc/20/10)*10);
  const ticks=Array.from({length:Math.ceil(tc/major)},(_,i)=>i*major).concat(tc);
  const minor=Math.max(1,Math.ceil(tc/360));
  const marks=Array.from({length:Math.ceil(tc/minor)},(_,i)=>i*minor).concat(tc);
  const rows=plan.groups??[];
  const gridBackground={backgroundImage:`linear-gradient(to right,rgba(71,85,105,.18) 1px,transparent 1px),linear-gradient(to right,rgba(71,85,105,.34) 1px,transparent 1px)`,backgroundSize:`${minor/tc*100}% 100%,${major/tc*100}% 100%`};
  const cellColors=["text-slate-800","bg-slate-100 text-slate-800","bg-slate-100 text-slate-800","bg-green-100 text-green-800","bg-red-100 text-red-800","bg-yellow-100 text-yellow-900","bg-red-200 text-red-900"];
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-3 text-xs">{(["verde","amarelo","vermelho","piscante","geral","apagado"] as FaseDiagrama[]).map(f=><span key={f} className="flex items-center gap-1"><span className="inline-block size-3 rounded" style={{background:phaseFill(f)}}/>{phaseLabel[f]}</span>)}</div>
    <div className="overflow-x-auto"><div className="min-w-[780px] px-2">
      <div className="flex items-center"><div className="w-40 shrink-0 text-xs font-semibold">Grupo / tempo (s)</div><div className="relative h-10 flex-1 mx-3 border-b border-slate-700">{ticks.map(t=><span key={t} className="absolute top-0 text-xs -translate-x-1/2 tabular-nums" style={{left:(t/tc*100)+"%"}}>{t}</span>)}{marks.map(t=><span key={t} className="absolute bottom-0 border-l border-slate-600" style={{left:(t/tc*100)+"%",height:t%major===0||t===tc?14:t%5===0?9:5}}/>)}</div></div>
      {rows.map((g,i)=><div key={i} className="flex items-stretch min-h-14"><div className="w-40 shrink-0 text-xs pr-2 flex items-center font-semibold">{nomeGrupo(g,grupos)}</div><div className="relative flex-1 mx-3 border-r border-slate-300" style={gridBackground}>
        <div className="absolute inset-x-0 top-1/2 h-5 -translate-y-1/2">
          {segmentosDiagrama(g,tc).map(s=><div key={s.inicio} title={phaseLabel[s.fase]+": "+s.inicio+"–"+s.fim+" s ("+(s.fim-s.inicio)+"s)"} className="absolute top-0 h-full flex items-center justify-center border-y border-black/20 text-[10px] font-semibold" style={{left:(s.inicio/tc*100)+"%",width:((s.fim-s.inicio)/tc*100)+"%",background:phaseFill(s.fase),color:s.fase==="amarelo"||s.fase==="piscante"?"#172333":"#fff"}}>
            {s.fim-s.inicio>0&&(s.fase==="amarelo"||s.fase==="geral"||s.fase==="piscante"||s.fim-s.inicio>=Math.max(5,tc/25))&&<span className="relative z-20 whitespace-nowrap text-[9px] font-bold px-px" style={{backgroundColor:s.fase==="piscante"?"#ffffff":undefined,borderRadius:s.fase==="piscante"?"2px":undefined}}>{s.fim-s.inicio}s</span>}
          </div>)}
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none z-10 opacity-40" style={gridBackground}/>
        </div>
      </div></div>)}
      <div className="flex items-center mt-1"><div className="w-40 shrink-0 text-xs text-slate-600">Início dos estágios</div><div className="relative h-9 flex-1 mx-3">{faixasEstagios(rows,tc).map(s=><div key={s.start} className="absolute top-0 border-t-2 border-x border-blue-500 text-blue-700 text-center text-[10px] pt-1" style={{left:(s.start/tc*100)+"%",width:((s.end-s.start)/tc*100)+"%"}} title={"Estágio "+s.stages.join(" / ")+" — início "+s.start+"s"}>Estágio {s.stages.join(" / ")}</div>)}</div></div>
    </div></div>
    <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm text-center"><thead><tr>{["Grupo","Estágio","Início","Verde","VM piscante","Amarelo","V. geral"].map(x=><th className="p-2 border-b text-center" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((g,i)=>{const t=tempos(g,tc);return <tr key={i} className="border-b">{[nomeGrupo(g,grupos),g.stage??1,t.start,t.verde,t.piscante,t.amarelo,t.geral].map((v,j)=><td key={j} className={"p-2 "+(j===0?"text-left":"text-center")}><span className={"inline-flex min-w-10 rounded px-2 py-1 font-medium tabular-nums "+(j===0?"justify-start text-left ":"justify-center ")+cellColors[j]}>{v}</span></td>)}</tr>})}</tbody></table></div>
  </div>;
}
export type OfficialAction="positions"|"groups"|"program"|"history";
export function Programacao({onEditing,canManage=false,embedded,initialSignal=""}:{onEditing:(value:boolean)=>void;canManage?:boolean;initialSignal?:string;embedded?:{key:string;planId:string;action:OfficialAction;onClose:()=>void}}){
  const [editing,setEditing]=useState(false);
  const [history,setHistory]=useState(false);
  const [exporting,setExporting]=useState(false);
  const [groupEditor,setGroupEditor]=useState<{signal:Semaforo;original:Group[];groups:Group[]}|null>(null);
  const [savingGroups,setSavingGroups]=useState(false);
  function closeGroups(){if(!savingGroups){setGroupEditor(null);onEditing(false);embedded?.onClose();}}
  async function saveGroups(){
   if(!canManage)return;
   if(!groupEditor||savingGroups)return;
   const {signal,original,groups}=groupEditor;
   const next=groups.map(g=>({...g,nome:g.nome.trim().toUpperCase()}));
   if(!next.length||next.some(g=>!g.nome)||new Set(next.map(g=>g.id)).size!==next.length||original.some(g=>!next.some(n=>n.id===g.id))){toast.error("Preencha todos os grupos e preserve os identificadores existentes.");return;}
   setSavingGroups(true);
   try{
    const db=firebaseClient().db,ref=doc(db,"semaforos",signal.key),prog=doc(db,"programacao",signal.key);
    await runTransaction(db,async tx=>{
     const snap=await tx.get(ref),programming=await tx.get(prog);
     if(!snap.exists())throw Error("Semáforo não encontrado.");
     const v=snap.data();
     if(canonical(v["grupos"]??[])!==canonical(signal.grupos))throw Error("Os grupos foram alterados por outro usuário. Reabra o cadastro.");
     const updates=Object.fromEntries(Object.entries(v).filter(([k])=>k==="posicoesVisuais"||k.startsWith("posicoesVisuais_")).map(([k,value])=>[k,renameVisual(value,next)]));
     tx.update(ref,{grupos:next,...updates});
     const data=syncGroups(programming.data()??{},next,String(v["subarea"]??signal.subarea),"ATUALIZAÇÃO DE GRUPOS NA PROGRAMAÇÃO");
     if(programming.exists())tx.update(prog,data);else tx.set(prog,{semaforo_id:signal.key,...data});
    });
    toast.success("Grupos salvos e sincronizados.");setGroupEditor(null);onEditing(false);
   }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível salvar os grupos.");}finally{setSavingGroups(false);}
  }
  const [positionEditor,setPositionEditor]=useState<{signal:Semaforo;plan:Plano;groups:Grupo[]}|null>(null);
  const [savingPositions,setSavingPositions]=useState(false);
  function closePositions(){if(!savingPositions&&window.confirm("Fechar editor? Ajustes ainda não salvos serão descartados.")){setPositionEditor(null);onEditing(false);embedded?.onClose();}}
  async function savePositions(visual:VisualConfig,center:{latitude:string;longitude:string}){
    if(!canManage)throw Error("Acesso somente para consulta.");
    if(!positionEditor)throw Error("EDITOR FECHADO.");
    const base=positionEditor.signal,db=firebaseClient().db,ref=doc(db,"semaforos",base.key);
    setSavingPositions(true);
    try{
      await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists())throw Error("SEMÁFORO NÃO ENCONTRADO.");const v=snap.data();const actual={visual:v["posicoesVisuais"]??{},legacy:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith("posicoesVisuais_"))),latitude:String(v["latitude"]??v["lat"]??v["Latitude"]??""),longitude:String(v["longitude"]??v["lng"]??v["Longitude"]??"")};const expected={visual:base.visual,legacy:base.legacy,latitude:base.latitude,longitude:base.longitude};if(canonical(actual)!==canonical(expected))throw Error("CONFIGURAÇÃO ALTERADA POR OUTRO USUÁRIO. REABRA O EDITOR.");tx.update(ref,{posicoesVisuais:visual,...center});});
      setSems(old=>old.map(x=>x.key===base.key?{...x,visual,...center}:x));
      setPositionEditor(old=>old?{...old,signal:{...old.signal,visual,...center}}:null);
    }finally{setSavingPositions(false);}
  }
  function toggleEdit(value:boolean){if(value&&!canManage)return;setEditing(value);onEditing(value);if(!value)embedded?.onClose();}
  const [sems,setSems]=useState<Semaforo[]>([]);
  const [search,setSearch]=useState("");
  const [area,setArea]=useState("");
  const [selected,setSelected]=useState(embedded?.key??initialSignal);
  const [loaded,setLoaded]=useState("");
  const [data,setData]=useState<Dados|null>(null);
  const [error,setError]=useState("");
  const [listError,setListError]=useState("");
  const [ready,setReady]=useState(false);
  const [planId,setPlanId]=useState(embedded?.planId??"");
  const [tab,setTab]=useState<"planos"|"agenda"|"grupos">("planos");
  useEffect(()=>onSnapshot(collection(firebaseClient().db,"semaforos"),snap=>{
    setSems(snap.docs.map(d=>{const v=d.data();return {key:d.id,id:String(v["id"]??d.id),endereco:String(v["endereco"]??""),subarea:String(v["subarea"]??"SEM SUBÁREA"),grupos:Array.isArray(v["grupos"])?v["grupos"]:[],latitude:String(v["latitude"]??v["lat"]??v["Latitude"]??""),longitude:String(v["longitude"]??v["lng"]??v["Longitude"]??""),visual:v["posicoesVisuais"]??{},legacy:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith("posicoesVisuais_")))};}).sort((a,b)=>a.id.localeCompare(b.id,"pt-BR",{numeric:true})));setListError("");setReady(true);
  },()=>{setListError("Não foi possível consultar o acervo.");setSems([]);setReady(false);}),[]);
  useEffect(()=>{
    if(!selected)return;
    return onSnapshot(doc(firebaseClient().db,"programacao",selected),snap=>{setData(snap.exists()?snap.data() as Dados:null);setLoaded(selected);setError("");},()=>{setData(null);setLoaded(selected);setError("Não foi possível carregar a programação. Confira as permissões.");});
  },[selected]);
  const sem=sems.find(s=>s.key===selected);
  const current=loaded===selected?data:null;
  const plans=Array.isArray(current?.planos)?ordenarPlanos(current.planos): [];
  const plan=plans.find(p=>String(p.planId)===planId)??plans[0];
  const grupos=sem?.grupos.length?sem.grupos:current?.grupos??[];
  function openPositions(){if(!canManage||!sem||!grupos.length)return;const positioningPlan:Plano=plan??{planId:"SEM_PLANO",type:"special",tc:0,offset:0};const gs=grupos.map(g=>({...g,...positioningPlan.groups?.find(x=>x.id===g.id),nome:g.nome??g.name??g.phase??""}));setPositionEditor({signal:sem,plan:positioningPlan,groups:gs});onEditing(true);}
  function openGroups(){if(!canManage||!sem)return;const original=grupos.map(g=>({...g,id:String(g.id??""),nome:g.nome??g.name??g.phase??""}));setGroupEditor({signal:sem,original,groups:structuredClone(original)});onEditing(true);}
  const [openedEmbedded,setOpenedEmbedded]=useState(false);
  useEffect(()=>{
    if(!embedded||openedEmbedded||(!canManage&&embedded.action!=="history")||!sem||loaded!==selected||error)return;
    setOpenedEmbedded(true);
    if(embedded.action==="positions"){if(!grupos.length){toast.error("Cadastre os grupos primeiro.");embedded.onClose();return;}openPositions();}
    else if(embedded.action==="groups")openGroups();
    else if(embedded.action==="history")setHistory(true);
    else toggleEdit(true);
  },[embedded,openedEmbedded,canManage,sem,loaded,selected,error]);
  const filtered=sems.filter(s=>(!area||s.subarea===area)&&[s.id,s.endereco,s.subarea].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <section className="space-y-4">
    {!embedded&&<div className="rounded-xl border bg-card p-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">Selecionar semáforo</h3><span className="text-xs rounded bg-orange-100 text-orange-900 px-2 py-1">{editing?"Modo de edição":"Consulta"}</span></div>
      {listError&&<p role="alert" className="text-red-700">{listError}</p>}
      <div className="grid gap-3 md:grid-cols-2"><input className={field} aria-label="Pesquisar semáforo" placeholder="Número ou endereço" value={search} onChange={e=>setSearch(e.target.value)}/><select className={field} aria-label="Subárea" value={area} onChange={e=>setArea(e.target.value)}><option value="">Todas as subáreas</option>{Array.from(new Set(sems.map(s=>s.subarea))).sort().map(s=><option key={s}>{s}</option>)}</select></div>
      <select className={field} aria-label="Semáforo" disabled={editing||!!positionEditor||!!groupEditor||history} value={selected} onChange={e=>{setSelected(e.target.value);setPlanId("");setLoaded("");setData(null);setError("");}}><option value="">{ready?"Selecione um semáforo":"Carregando..."}</option>{sem&&!filtered.some(s=>s.key===sem.key)&&<option value={sem.key}>{sem.id} — {sem.endereco}</option>}{filtered.map(s=><option key={s.key} value={s.key}>{s.id} — {s.endereco}</option>)}</select>
      {sem&&<p className="text-sm text-muted-foreground">{sem.subarea} · {grupos.length} grupo(s) · {plans.length} plano(s)</p>}
    </div>}
    {selected&&loaded!==selected&&<p>Carregando programação...</p>}
    {selected&&loaded===selected&&error&&<p role="alert" className="text-red-700">{error}</p>}
    {sem&&loaded===selected&&!error&&editing?(embedded?<Dialog open onOpenChange={v=>{if(!v&&window.confirm("Descartar edição não salva?"))toggleEdit(false);}}><DialogContent className="w-[98vw] max-w-[1800px] max-h-[96dvh] overflow-y-auto"><DialogTitle>EDITAR PROGRAMAÇÃO — {sem.id}</DialogTitle><DialogDescription>{sem.endereco}</DialogDescription><EditorProgramacao key={selected} semaforo={sem} initial={current} grupos={grupos} onClose={()=>toggleEdit(false)} diagram={p=><Diagrama plan={p} grupos={grupos}/>} /></DialogContent></Dialog>:<EditorProgramacao key={selected} semaforo={sem} initial={current} grupos={grupos} onClose={()=>toggleEdit(false)} diagram={p=><Diagrama plan={p} grupos={grupos}/>} />):!embedded&&sem&&loaded===selected&&!error&&<>
      <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={!current||exporting} onClick={async()=>{if(!sem||!current)return;setExporting(true);try{await exportarFicha(sem,current,grupos);}catch(e){toast.error(e instanceof Error?e.message:"Não foi possível exportar o PDF.");}finally{setExporting(false);}}}>{exporting?"Gerando PDF...":"Exportar PDF"}</Button><Button variant="outline" onClick={()=>setHistory(true)}>Histórico</Button>{canManage&&<><Button variant="outline" disabled={!grupos.length||!!positionEditor} onClick={()=>{openPositions();}}>Posicionar fases</Button><Button variant="outline" onClick={()=>{openGroups();}}>Identificar fases</Button><Button onClick={()=>toggleEdit(true)}>Editar programação</Button></>}</div>
      <div className="flex flex-wrap gap-2">{([["planos","Planos"],["agenda","Agendamento semanal"],["grupos","Grupos"]] as const).map(([v,t])=><Button key={v} variant={tab===v?"default":"outline"} onClick={()=>setTab(v)}>{t}</Button>)}</div>
      <div className="rounded-xl border bg-card p-4 space-y-4">
        {tab==="planos"?<>{plans.length===0?<p>Nenhum plano cadastrado neste semáforo.</p>:<><div className="flex flex-wrap gap-2">{plans.map(p=><Button key={p.planId} variant={p===plan?"default":"outline"} className={p===plan?"bg-[#2f3b4c] text-white ring-2 ring-orange-400 ring-offset-2":""} onClick={()=>setPlanId(String(p.planId))}>{titulo(p)}</Button>)}</div>{plan&&<><h3 className="font-semibold text-lg">{titulo(plan)}</h3>{plan.type!=="special"&&<div className="flex gap-6 text-sm"><span>Tempo de ciclo: <b>{plan.tc??120}s</b></span><span>Defasagem: <b>{plan.offset??0}s</b></span></div>}<Diagrama plan={plan} grupos={grupos}/></>}</>}</>:tab==="agenda"?<AgendaSemanal agenda={current?.agendamento??{}} plans={plans}/>:<ul className="space-y-2">{grupos.map((g,i)=><li key={i} className="border-b py-2"><b>{g.id}</b> — {g.nome??g.name??g.phase??"Sem nome"}</li>)}</ul>}
      </div>
      <div className="rounded-xl border bg-card p-4 space-y-2"><h3 className="font-semibold">Observações e última atualização</h3><p className="whitespace-pre-wrap text-sm">{current?.observacoes||"Sem observações."}</p><p className="text-sm text-muted-foreground">{current?.ultima_atualizacao?.toDate?.().toLocaleString("pt-BR")??"Sem data de atualização"}{current?.usuario_edicao?" · "+current.usuario_edicao:""}</p>{current?.motivo_edicao&&<p className="text-sm">Motivo: {current.motivo_edicao}</p>}</div>
    </>}
    {history&&sem&&<Historico signal={sem} current={current} canManage={canManage} onClose={()=>{setHistory(false);embedded?.onClose();}}/>}
    {embedded&&!openedEmbedded&&(error||listError||(!canManage&&embedded.action!=="history")||ready&&!sem)&&<div className="rounded border p-3"><p>{error||listError||"Semáforo indisponível."}</p><Button onClick={embedded.onClose}>Fechar</Button></div>}
    {groupEditor&&<Dialog open onOpenChange={v=>{if(!v)closeGroups();}}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogTitle>IDENTIFICAR FASES — {groupEditor.signal.id}</DialogTitle><DialogDescription>{groupEditor.signal.endereco} — cadastro compartilhado com o Acervo.</DialogDescription><form className="space-y-3" onSubmit={e=>{e.preventDefault();void saveGroups();}}><GroupFields groups={groupEditor.groups} originalGroups={groupEditor.original} busy={savingGroups} existing onChange={groups=>setGroupEditor(old=>old?{...old,groups}:null)}/><div className="flex gap-2"><Button type="submit" disabled={savingGroups}>{savingGroups?"Salvando...":"Salvar"}</Button><Button type="button" variant="outline" disabled={savingGroups} onClick={closeGroups}>Cancelar</Button></div></form></DialogContent></Dialog>}
    {positionEditor&&<Dialog open onOpenChange={v=>{if(!v)closePositions();}}><DialogContent className="w-[98vw] max-w-[1800px] max-h-[96dvh] overflow-y-auto p-4"><DialogTitle>POSICIONAR FASES — {positionEditor.signal.id}</DialogTitle><DialogDescription>Editor compartilhado com o Simulador. As posições salvas serão usadas também no PDF. Os tempos oficiais dos planos não serão alterados.</DialogDescription><MapaMovimentos signal={positionEditor.signal} plan={positionEditor.plan} groups={positionEditor.groups} elapsed={0} offset={positionEditor.plan.offset??0} directSave onSaved={savePositions}/><Button variant="outline" disabled={savingPositions} onClick={closePositions}>Fechar editor</Button></DialogContent></Dialog>}
  </section>;
}
