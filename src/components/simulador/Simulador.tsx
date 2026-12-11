import { useEffect,useRef,useState } from "react";
import { collection,doc,onSnapshot } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { ordenarPlanos,segmentosDiagrama,type Grupo,type Plano } from "../programacao/model";
import { estadoGrupo,cicloLocal,type Estado } from "./engine";
import { MapaMovimentos, type VisualConfig } from "./MapaMovimentos";
type Signal={key:string;id:string;endereco:string;subarea:string;grupos:Grupo[];latitude:string;longitude:string;visual:VisualConfig;legacy:Record<string,VisualConfig>};
const field="w-full rounded-md border bg-background px-3 py-2";
const labels:Record<Estado,string>={verde:"VERDE",amarelo:"AMARELO",vermelho:"VERMELHO",apagado:"APAGADO","vermelho-piscante":"VERMELHO PISCANTE","amarelo-piscante":"AMARELO PISCANTE"};
const colors={verde:"#00a651",amarelo:"#ffc000",vermelho:"#ef4444",apagado:"#64748b",geral:"#991b1b",piscante:"#ef4444"};
function Luz({state,t}:{state:Estado;t:number}){
  const flash=Math.floor(t)%2===0;
  return <div className="flex flex-col items-center gap-2"><div className="flex flex-col gap-2 rounded-xl bg-slate-900 p-3 shadow-md" aria-label={labels[state]}>{(["vermelho","amarelo","verde"] as const).map(k=><div key={k} className="size-9 rounded-full border border-black/30" style={{background:state===k||(state===k+"-piscante"&&flash)?colors[k]:"#374151"}}/>)}</div><span className="text-xs font-semibold text-center">{labels[state]}</span></div>;
}
export function Simulador(){
  const [signals,setSignals]=useState<Signal[]>([]);
  const [search,setSearch]=useState("");
  const [area,setArea]=useState("");
  const [selected,setSelected]=useState("");
  const [plans,setPlans]=useState<Plano[]>([]);
  const [loaded,setLoaded]=useState("");
  const [planId,setPlanId]=useState("");
  const [listError,setListError]=useState("");
  const [error,setError]=useState("");
  const [running,setRunning]=useState(false);
  const [speed,setSpeed]=useState(1);
  const [elapsed,setElapsed]=useState(0);
  const [customOffset,setCustomOffset]=useState<number|null>(null);
  const [networkTab,setNetworkTab]=useState<"mapa"|"grupos">("mapa");
  const clock=useRef(0);
  const last=useRef<number|null>(null);
  useEffect(()=>onSnapshot(collection(firebaseClient().db,"semaforos"),snap=>{setSignals(snap.docs.map(d=>{const v=d.data();return {key:d.id,id:String(v.id??d.id),endereco:String(v.endereco??""),subarea:String(v.subarea??"SEM SUBÁREA"),grupos:Array.isArray(v.grupos)?v.grupos:[],latitude:String(v.latitude??v.lat??v.Latitude??""),longitude:String(v.longitude??v.lng??v.Longitude??""),visual:v.posicoesVisuais??{},legacy:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith("posicoesVisuais_"))) as Record<string,VisualConfig>};}).sort((a,b)=>a.id.localeCompare(b.id,"pt-BR",{numeric:true})));setListError("");},()=>setListError("NÃO FOI POSSÍVEL CARREGAR O ACERVO.")),[]);
  useEffect(()=>{if(!selected)return;return onSnapshot(doc(firebaseClient().db,"programacao",selected),snap=>{const v=snap.data();setPlans(ordenarPlanos(Array.isArray(v?.planos)?v.planos:[]));setLoaded(selected);setError("");},()=>{setPlans([]);setLoaded(selected);setError("NÃO FOI POSSÍVEL CARREGAR A PROGRAMAÇÃO.");});},[selected]);
  useEffect(()=>{
    if(!running)return;
    let frame=0;
    last.current=performance.now();
    const tick=(now:number)=>{if(last.current!==null)clock.current+=(now-last.current)*speed/1000;last.current=now;setElapsed(Math.floor(clock.current));frame=requestAnimationFrame(tick);};
    frame=requestAnimationFrame(tick);
    return ()=>{cancelAnimationFrame(frame);last.current=null;};
  },[running,speed]);
  function stop(){setRunning(false);clock.current=0;last.current=null;setElapsed(0);}
  const sem=signals.find(s=>s.key===selected);
  const current=loaded===selected?plans:[];
  const plan=current.find(p=>String(p.planId)===planId)??current[0];
  const special=!!plan&&["PISCANTE","APAGADO"].includes(String(plan.planId).toUpperCase());
  const tc=plan?.tc??0;
  const valid=!!plan&&(special||(Number.isSafeInteger(tc)&&tc>0&&tc<=3600));
  const offset=customOffset??plan?.offset??0;
  const groups=special?sem?.grupos??[]:plan?.groups??[];
  const filtered=signals.filter(s=>(!area||s.subarea===area)&&[s.id,s.endereco,s.subarea].join(" ").toUpperCase().includes(search.trim()));
  const local=plan?cicloLocal(plan,elapsed,offset):0;
  const global=tc>0?Math.floor(elapsed)%tc:Math.floor(elapsed);
  return <section className="space-y-4">
    <div className="rounded-xl border bg-card p-4 space-y-3">
      <h3 className="font-semibold">SIMULAÇÃO INDIVIDUAL</h3><p className="text-sm text-muted-foreground">Simulação local, sem comunicação com controladores reais. Alterações de defasagem não são gravadas no Firebase.</p>
      {listError&&<p role="alert" className="text-red-700">{listError}</p>}
      <div className="grid gap-2 md:grid-cols-2"><input className={field} placeholder="NÚMERO OU ENDEREÇO" aria-label="Pesquisar semáforo" value={search} onChange={e=>setSearch(e.target.value.toUpperCase())}/><select className={field} aria-label="Subárea" value={area} onChange={e=>setArea(e.target.value)}><option value="">TODAS AS SUBÁREAS</option>{Array.from(new Set(signals.map(s=>s.subarea))).sort().map(a=><option key={a}>{a}</option>)}</select></div>
      <select className={field} aria-label="Semáforo" value={selected} onChange={e=>{stop();setSelected(e.target.value);setLoaded("");setPlans([]);setPlanId("");setCustomOffset(null);setError("");}}><option value="">SELECIONE O SEMÁFORO</option>{sem&&!filtered.some(s=>s.key===sem.key)&&<option value={sem.key}>{sem.id} — {sem.endereco}</option>}{filtered.map(s=><option key={s.key} value={s.key}>{s.id} — {s.endereco.toUpperCase()}</option>)}</select>
      {selected&&loaded!==selected&&<p>CARREGANDO PLANOS...</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}
      {selected&&loaded===selected&&!error&&<select className={field} aria-label="Plano" value={plan?String(plan.planId):""} onChange={e=>{stop();setPlanId(e.target.value);setCustomOffset(null);}}>{!current.length&&<option value="">SEM PLANOS CADASTRADOS</option>}{current.map(p=><option key={p.planId} value={p.planId}>{["PISCANTE","APAGADO"].includes(String(p.planId).toUpperCase())?"MODO ":"PLANO "}{String(p.planId).toUpperCase()}{p.tc?" — TC: "+p.tc+"s":""}</option>)}</select>}
    </div>
    {plan&&<><div className="rounded-xl border bg-card p-4 space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-muted-foreground">TEMPO DA SIMULAÇÃO</p><strong className="text-3xl tabular-nums">{global}s</strong></div><div className="text-sm"><p>CICLO: <b>{special?"SEM CICLO":tc+"s"}</b></p><p>DEFASAGEM: <b>{offset}s</b></p></div><div className="flex gap-2"><Button disabled={!valid||running||!groups.length} onClick={()=>setRunning(true)}>Iniciar</Button><Button variant="outline" disabled={!running} onClick={()=>setRunning(false)}>Pausar</Button><Button variant="destructive" onClick={stop}>Parar</Button></div></div>
      <div className="flex flex-wrap items-end gap-3"><label className="text-sm">VELOCIDADE<select className={field} value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[1,2,5,10].map(n=><option key={n} value={n}>{n}x</option>)}</select></label>{!special&&<><label className="text-sm">DEFASAGEM DE TESTE (s)<input className={field} type="number" min={0} max={Math.max(0,tc-1)} value={offset} onChange={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=0&&n<tc)setCustomOffset(n);}}/></label><Button variant="outline" onClick={()=>setCustomOffset(null)}>Restaurar defasagem</Button></>}</div>
      {!valid&&<p role="alert" className="text-red-700">CICLO INVÁLIDO.</p>}
      {!special&&valid&&<label className="block text-sm">POSIÇÃO NO CICLO<input className="w-full" type="range" min={0} max={tc-1} step={1} value={global} onChange={e=>{setRunning(false);clock.current=Number(e.target.value);setElapsed(clock.current);}}/></label>}
    </div><div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start"><div className="min-w-0 space-y-3">    {!special&&valid&&<div className="rounded-xl border bg-card p-4 space-y-3"><h3 className="font-semibold">DIAGRAMA SINCRONIZADO</h3><p className="text-xs text-muted-foreground">Cursor no tempo local do plano: {local}s (considerando a defasagem).</p><div className="overflow-x-auto"><div className="min-w-[460px]"><div className="flex"><span className="w-28 shrink-0"/><div className="relative h-7 flex-1">{Array.from({length:11},(_,i)=>i).map(i=><span key={i} className="absolute text-xs -translate-x-1/2" style={{left:i*10+"%"}}>{Math.round(tc*i/10)}</span>)}</div></div>{groups.map((g,i)=><div key={i} className="flex items-center py-2"><span className="w-40 shrink-0 text-xs">{g.id} — {sem?.grupos.find(x=>x.id===g.id)?.nome??g.name}</span><div className="relative h-6 flex-1 border">{segmentosDiagrama(g,tc).map(s=><div key={s.inicio} className="absolute h-full flex items-center justify-center text-[10px] font-semibold" title={s.fase+" "+(s.fim-s.inicio)+"s"} style={{left:s.inicio/tc*100+"%",width:(s.fim-s.inicio)/tc*100+"%",background:s.fase==="piscante"?"repeating-linear-gradient(135deg,#ef4444 0 3px,#fff 3px 6px)":colors[s.fase],color:s.fase==="amarelo"||s.fase==="piscante"?"#111827":"white"}}>{s.fim-s.inicio>=3?s.fim-s.inicio+"s":""}</div>)}<div className="absolute -top-2 -bottom-2 w-0.5 bg-slate-900 z-10" style={{left:local/tc*100+"%"}}/></div></div>)}</div></div></div>}
    {special&&<div className="rounded-xl border bg-card p-4 font-semibold">MODO {String(plan.planId).toUpperCase()}</div>}
    </div><div className="min-w-0 rounded-xl border bg-card p-3 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">PAINEL DA REDE</h3><div className="flex gap-1"><Button size="sm" variant={networkTab==="grupos"?"default":"outline"} onClick={()=>setNetworkTab("grupos")}>Grupos</Button><Button size="sm" variant={networkTab==="mapa"?"default":"outline"} onClick={()=>setNetworkTab("mapa")}>Mapa</Button></div></div>
    {networkTab==="mapa"&&sem?<MapaMovimentos key={sem.key+":"+plan.planId} signal={sem} plan={plan} groups={groups} elapsed={elapsed} offset={offset}/>:<div className="rounded-xl border bg-card p-4 space-y-3"><h3 className="font-semibold">ESTADO DOS GRUPOS</h3>{!groups.length&&<p>NENHUM GRUPO DISPONÍVEL.</p>}<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{groups.map((g,i)=><div key={g.id??i} className="rounded-lg border p-3 space-y-3 text-center"><h4 className="text-sm font-semibold">{g.id} — {sem?.grupos.find(x=>x.id===g.id)?.nome??g.nome??g.name??g.phase}</h4><Luz state={estadoGrupo(g,plan,elapsed,offset)} t={elapsed}/></div>)}</div></div>}
    </div></div></>}
  </section>;
}
