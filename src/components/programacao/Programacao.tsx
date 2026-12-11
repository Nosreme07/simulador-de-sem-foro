import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, type Timestamp } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { EditorProgramacao } from "./EditorProgramacao";
import { segmentos, tempos, ordenarPlanos, faixasEstagios, type Grupo, type Plano, type Fase } from "./model";

type Semaforo={key:string;id:string;endereco:string;subarea:string;grupos:Grupo[]};
export type Evento={hora:string;nomePlano:string};
export type Dados={grupos?:Grupo[];planos?:Plano[];agendamento?:Record<string,Evento[]>;observacoes?:string;ultima_atualizacao?:Timestamp;motivo_edicao?:string;usuario_edicao?:string;subarea?:string};
const dias=[["seg","Segunda"],["ter","Terça"],["qua","Quarta"],["qui","Quinta"],["sex","Sexta"],["sab","Sábado"],["dom","Domingo"]];
const cor:Record<Fase,string>={verde:"#00a651",piscante:"#ef4444",amarelo:"#ffc000",vermelho:"#ef4444",apagado:"#64748b"};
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
  return <div className="space-y-4">
    <div className="flex flex-wrap gap-2 text-xs">{(["verde","amarelo","vermelho","piscante","apagado"] as Fase[]).map(f=><span key={f} className="flex items-center gap-1"><span className="inline-block size-3 rounded" style={{background:f==="piscante"?"repeating-linear-gradient(90deg,#ef4444 0 4px,#fff 4px 8px)":cor[f]}}/>{f==="piscante"?"Vermelho piscante":f}</span>)}</div>
    <div className="overflow-x-auto"><div className="min-w-[680px]">
      <div className="flex items-center mb-4"><div className="w-40 shrink-0 text-xs font-semibold">Grupo / tempo (s)</div><div className="relative h-10 flex-1 mx-3 border-b border-slate-700">{ticks.map(t=><span key={t} className="absolute top-0 text-xs -translate-x-1/2 tabular-nums" style={{left:(t/tc*100)+"%"}}>{t}</span>)}{marks.map(t=><span key={t} className="absolute bottom-0 border-l border-slate-600" style={{left:(t/tc*100)+"%",height:t%major===0||t===tc?14:t%5===0?9:5}}/>)}</div></div>
      {rows.map((g,i)=><div key={i} className="flex items-center min-h-12"><div className="w-40 shrink-0 text-xs pr-2"><strong>{g.id}</strong> {grupos.find(x=>x.id===g.id)?.nome??g.name??g.phase}</div><div className="relative h-7 flex-1 mx-3 bg-slate-100 border rounded-sm">{segmentos(g,tc).map(s=><div key={s.inicio} title={s.fase+": "+s.inicio+"–"+s.fim+" s"} className="absolute top-0 h-full flex items-center justify-center text-[10px] font-semibold" style={{left:(s.inicio/tc*100)+"%",width:((s.fim-s.inicio)/tc*100)+"%",background:s.fase==="piscante"?"repeating-linear-gradient(135deg,#ef4444 0 3px,#fff 3px 6px)":cor[s.fase],color:s.fase==="amarelo"||s.fase==="piscante"?"#172333":"#fff"}}>{s.fase==="amarelo"?<span className="relative z-10 whitespace-nowrap text-[9px] font-bold">{s.fim-s.inicio}s</span>:s.fim-s.inicio>=Math.max(5,tc/25)?s.fim-s.inicio+"s":""}</div>)}</div></div>)}
    <div className="flex items-center mt-2"><div className="w-40 shrink-0 text-xs text-slate-600">Início dos estágios</div><div className="relative h-9 flex-1 mx-3">{faixasEstagios(rows,tc).map(s=><div key={s.start} className="absolute top-0 border-t-2 border-x border-blue-500 text-blue-700 text-center text-[10px] pt-1" style={{left:(s.start/tc*100)+"%",width:((s.end-s.start)/tc*100)+"%"}} title={"Estágio "+s.stages.join(" / ")+" — início "+s.start+"s"}>Estágio {s.stages.join(" / ")}</div>)}</div></div>
    </div></div>
    <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr>{["Grupo","Estágio","Início","Verde","VM piscante","Amarelo","V. geral"].map(x=><th className="p-2 border-b" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map((g,i)=>{const t=tempos(g,tc);return <tr key={i} className="border-b">{[g.id,g.stage??1,t.start,t.verde,t.piscante,t.amarelo,t.geral].map((v,j)=><td key={j} className="p-2">{v}</td>)}</tr>})}</tbody></table></div>
  </div>;
}
export function Programacao({onEditing}:{onEditing:(value:boolean)=>void}){
  const [editing,setEditing]=useState(false);
  function toggleEdit(value:boolean){setEditing(value);onEditing(value);}
  const [sems,setSems]=useState<Semaforo[]>([]);
  const [search,setSearch]=useState("");
  const [area,setArea]=useState("");
  const [selected,setSelected]=useState("");
  const [loaded,setLoaded]=useState("");
  const [data,setData]=useState<Dados|null>(null);
  const [error,setError]=useState("");
  const [listError,setListError]=useState("");
  const [ready,setReady]=useState(false);
  const [planId,setPlanId]=useState("");
  const [tab,setTab]=useState<"planos"|"agenda"|"grupos">("planos");
  useEffect(()=>onSnapshot(collection(firebaseClient().db,"semaforos"),snap=>{
    setSems(snap.docs.map(d=>{const v=d.data();return {key:d.id,id:String(v.id??d.id),endereco:String(v.endereco??""),subarea:String(v.subarea??"SEM SUBÁREA"),grupos:Array.isArray(v.grupos)?v.grupos:[]};}).sort((a,b)=>a.id.localeCompare(b.id,"pt-BR",{numeric:true})));setListError("");setReady(true);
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
  const filtered=sems.filter(s=>(!area||s.subarea===area)&&[s.id,s.endereco,s.subarea].join(" ").toLowerCase().includes(search.toLowerCase()));
  return <section className="space-y-4">
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">Selecionar semáforo</h3><span className="text-xs rounded bg-orange-100 text-orange-900 px-2 py-1">{editing?"Modo de edição":"Consulta"}</span></div>
      {listError&&<p role="alert" className="text-red-700">{listError}</p>}
      <div className="grid gap-3 md:grid-cols-2"><input className={field} aria-label="Pesquisar semáforo" placeholder="Número ou endereço" value={search} onChange={e=>setSearch(e.target.value)}/><select className={field} aria-label="Subárea" value={area} onChange={e=>setArea(e.target.value)}><option value="">Todas as subáreas</option>{Array.from(new Set(sems.map(s=>s.subarea))).sort().map(s=><option key={s}>{s}</option>)}</select></div>
      <select className={field} aria-label="Semáforo" disabled={editing} value={selected} onChange={e=>{setSelected(e.target.value);setPlanId("");setLoaded("");setData(null);setError("");}}><option value="">{ready?"Selecione um semáforo":"Carregando..."}</option>{sem&&!filtered.some(s=>s.key===sem.key)&&<option value={sem.key}>{sem.id} — {sem.endereco}</option>}{filtered.map(s=><option key={s.key} value={s.key}>{s.id} — {s.endereco}</option>)}</select>
      {sem&&<p className="text-sm text-muted-foreground">{sem.subarea} · {grupos.length} grupo(s) · {plans.length} plano(s)</p>}
    </div>
    {selected&&loaded!==selected&&<p>Carregando programação...</p>}
    {selected&&loaded===selected&&error&&<p role="alert" className="text-red-700">{error}</p>}
    {sem&&loaded===selected&&!error&&editing?<EditorProgramacao key={selected} semaforo={sem} initial={current} grupos={grupos} onClose={()=>toggleEdit(false)} diagram={p=><Diagrama plan={p} grupos={grupos}/>} />:sem&&loaded===selected&&!error&&<>
      <div className="flex justify-end"><Button onClick={()=>toggleEdit(true)}>Editar programação</Button></div>
      <div className="flex flex-wrap gap-2">{([["planos","Planos"],["agenda","Agendamento semanal"],["grupos","Grupos"]] as const).map(([v,t])=><Button key={v} variant={tab===v?"default":"outline"} onClick={()=>setTab(v)}>{t}</Button>)}</div>
      <div className="rounded-xl border bg-card p-4 space-y-4">
        {tab==="planos"?<>{plans.length===0?<p>Nenhum plano cadastrado neste semáforo.</p>:<><div className="flex flex-wrap gap-2">{plans.map(p=><Button key={p.planId} variant={p===plan?"default":"outline"} className={p===plan?"bg-[#2f3b4c] text-white ring-2 ring-orange-400 ring-offset-2":""} onClick={()=>setPlanId(String(p.planId))}>{titulo(p)}</Button>)}</div>{plan&&<><h3 className="font-semibold text-lg">{titulo(plan)}</h3>{plan.type!=="special"&&<div className="flex gap-6 text-sm"><span>Tempo de ciclo: <b>{plan.tc??120}s</b></span><span>Defasagem: <b>{plan.offset??0}s</b></span></div>}<Diagrama plan={plan} grupos={grupos}/></>}</>}</>:tab==="agenda"?<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{dias.map(([k,n])=><div className="border rounded-lg p-3" key={k}><h4 className="font-semibold mb-2">{n}</h4>{(current?.agendamento?.[k]??[]).slice().sort((a,b)=>String(a.hora).localeCompare(String(b.hora))).map((e,i)=><div key={i} className="flex justify-between gap-2 text-sm border-t py-2"><b>{e.hora}</b><span>{e.nomePlano}</span></div>)}{!current?.agendamento?.[k]?.length&&<p className="text-xs text-muted-foreground">Sem agendamento</p>}</div>)}</div>:<ul className="space-y-2">{grupos.map((g,i)=><li key={i} className="border-b py-2"><b>{g.id}</b> — {g.nome??g.name??g.phase??"Sem nome"}</li>)}</ul>}
      </div>
      <div className="rounded-xl border bg-card p-4 space-y-2"><h3 className="font-semibold">Observações e última atualização</h3><p className="whitespace-pre-wrap text-sm">{current?.observacoes||"Sem observações."}</p><p className="text-sm text-muted-foreground">{current?.ultima_atualizacao?.toDate?.().toLocaleString("pt-BR")??"Sem data de atualização"}{current?.usuario_edicao?" · "+current.usuario_edicao:""}</p>{current?.motivo_edicao&&<p className="text-sm">Motivo: {current.motivo_edicao}</p>}</div>
    </>}
  </section>;
}
