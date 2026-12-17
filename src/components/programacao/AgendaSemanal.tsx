import type { Plano } from "./model";
import type { Evento } from "./Programacao";

const days=[["seg","SEGUNDA"],["ter","TERÇA"],["qua","QUARTA"],["qui","QUINTA"],["sex","SEXTA"],["sab","SÁBADO"],["dom","DOMINGO"]] as const;
// Fixed, distinct plan colors, shared by consultation and editing.
const palette=[
  ["#f3e8f7","#c084cf","#86198f"],["#e0f2ee","#70c7b5","#08796d"],
  ["#e8eaf6","#9fa8da","#3730a3"],["#fce7ef","#f19ab8","#be185d"],
  ["#def7fa","#67d2df","#087f8c"],["#ffedd5","#fdba74","#9a3412"],
  ["#dbeafe","#93c5fd","#1d4ed8"],["#ecfccb","#a3d65c","#3f6212"],
  ["#ede9fe","#a78bfa","#6d28d9"],["#fee2e2","#fca5a5","#b91c1c"],
  ["#dcfce7","#86efac","#166534"],["#fdf2f8","#e879b8","#9d174d"],
  ["#e0e7ff","#818cf8","#4338ca"],["#f5e9dc","#c8a47d","#784b20"],
  ["#ccfbf1","#2dd4bf","#115e59"],
];
export function planKey(value:string){
  const k=String(value).trim().toUpperCase().replace(/^(PLANO|MODO)\s+/,"").trim();
  return /^\d+$/.test(k)?String(Number(k)).padStart(2,"0"):k;
}
export function planColor(value:string){
  const k=planKey(value);
  if(k==="PISCANTE")return ["#fff5df","#f5c66d","#9a5700"];
  if(k==="APAGADO")return ["#e5e7eb","#9ca3af","#374151"];
  const n=Number(k);
  return Number.isInteger(n)&&n>=1&&n<=15?palette[n-1]??["#f1f5f9","#cbd5e1","#475569"]:["#f1f5f9","#cbd5e1","#475569"];
}
export function cycleLabel(value:string,plans:Plano[]){
  const k=planKey(value);
  if(k==="PISCANTE"||k==="APAGADO")return "SEM CICLO";
  const p=plans.find(p=>planKey(p.planId)===k);
  if(!p)return "TC NÃO INFORMADO";
  if(p.type==="special")return "SEM CICLO";
  return typeof p.tc==="number"&&Number.isFinite(p.tc)&&p.tc>0?"TC: "+p.tc+"s":"TC NÃO INFORMADO";
}
export function AgendaSemanal({agenda,plans,onRemove,onEdit,title}:{agenda:Record<string,Evento[]>;plans:Plano[];onRemove?:(day:string,index:number)=>void;onEdit?:(day:string,index:number)=>void;title?:string}){
  return <section className="space-y-3">
    <h3 className="text-center text-base font-semibold">{title??(onRemove?"PROGRAMAÇÃO SEMANAL — RASCUNHO":"PROGRAMAÇÃO SEMANAL ATIVA")}</h3>
    <div className="overflow-x-auto pb-2">
      <div className="grid grid-cols-7 gap-2 min-w-[980px] rounded-lg border bg-muted/30 p-2">
        {days.map(([key,name])=>{
          const events=(agenda[key]??[]).map((e,index)=>({e,index})).sort((a,b)=>String(a.e.hora).localeCompare(String(b.e.hora)));
          return <div key={key} className="min-h-56 rounded-md border bg-card p-2">
            <h4 className="mb-3 border-b pb-2 text-center text-xs font-semibold text-muted-foreground">{name}</h4>
            <div className="space-y-2">{events.map(({e,index})=>{
              const [bg,border,fg]=planColor(e.nomePlano);
              const k=planKey(e.nomePlano);
              return <article key={index} className="rounded-md border p-2 shadow-sm" style={{backgroundColor:bg,borderColor:border,color:fg}}>
                <div className="flex items-center justify-between gap-1"><time className="text-sm font-bold tabular-nums text-slate-900">{e.hora}</time><div className="flex items-center gap-1">{onEdit&&<button type="button" className="rounded px-1 hover:bg-black/10 focus-visible:outline" aria-label={"EDITAR "+e.hora+" "+name} title="EDITAR HORÁRIO" onClick={()=>onEdit(key,index)}>✎</button>}{onRemove&&<button type="button" className="rounded px-1 text-base leading-none hover:bg-black/10 focus-visible:outline" aria-label={"REMOVER "+e.hora+" "+name} title="REMOVER HORÁRIO" onClick={()=>onRemove(key,index)}>×</button>}</div></div>
                <div className="mt-2 text-center text-xs font-bold break-words">{k==="PISCANTE"||k==="APAGADO"?"MODO "+k:"PLANO "+k}</div>
                <div className="mt-1 text-center text-xs font-semibold">{cycleLabel(e.nomePlano,plans)}</div>
              </article>;
            })}{events.length===0&&<p className="rounded border border-dashed p-2 text-center text-[10px] text-muted-foreground">SEM AGENDAMENTO</p>}</div>
          </div>;
        })}
      </div>
    </div>
  </section>;
}
