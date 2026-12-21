import type {Grupo,Plano} from "../programacao/model";
import type {VisualConfig} from "./MapaMovimentos";
export type Signal={key:string;id:string;endereco:string;subarea:string;grupos:Grupo[];latitude:string;longitude:string;visual:VisualConfig;legacy:Record<string,VisualConfig>;ordemSimulador?:number};
export type NetworkSignal={signal:Signal;plan:Plano;groups:Grupo[];offset:number;requestedPlanId?:string};
export const keyPlan=(v:unknown)=>{const s=String(v).trim().toUpperCase().replace(/^(PLANO|MODO)\s+/,"");return /^\d+$/.test(s)?String(Number(s)).padStart(2,"0"):s;};
export const isSpecial=(p:Plano)=>["PISCANTE","APAGADO"].includes(keyPlan(p.planId));
export const validCycle=(p:Plano)=>Number.isSafeInteger(p.tc)&&p.tc!>0&&p.tc!<=3600;
export const normalizeOffset=(n:number,tc:number)=>((Math.round(n)%tc)+tc)%tc;
export function draggedOffset(initial:number,delta:number,width:number,tc:number){return normalizeOffset(initial+delta*tc/Math.max(1,width),tc);}

// Simulation-only fallback: never replace an existing (even invalid) requested plan.
export function resolveNetworkPlan(plans:Plano[],requested:unknown):Plano|undefined{
 const id=keyPlan(requested);
 const exact=plans.find(p=>keyPlan(p.planId)===id);
 if(exact)return isSpecial(exact)||validCycle(exact)?{...exact,planId:id}:undefined;
 if(!/^\d+$/.test(id))return undefined;
 const flashing=plans.find(p=>keyPlan(p.planId)==="PISCANTE");
 return flashing?{...flashing,planId:"PISCANTE",type:"special",tc:0,offset:0}:undefined;
}

export function orderRank(value:unknown):number|undefined{return typeof value==="number"&&Number.isSafeInteger(value)&&value>=0?value:undefined;}
export function sortNetwork<T extends {signal:{id:string;key:string;ordemSimulador?:number}}>(items:T[]):T[]{return [...items].sort((a,b)=>(orderRank(a.signal.ordemSimulador)??Number.MAX_SAFE_INTEGER)-(orderRank(b.signal.ordemSimulador)??Number.MAX_SAFE_INTEGER)||a.signal.id.localeCompare(b.signal.id,"pt-BR",{numeric:true})||a.signal.key.localeCompare(b.signal.key));}
export function orderChanged(items:{signal:{key:string}}[],baseline:string[]){return items.length===baseline.length&&items.some((item,i)=>item.signal.key!==baseline[i]);}
export function restoreNetworkOrder<T extends {signal:{key:string}}>(items:T[],baseline:string[]):T[]{const rank=new Map(baseline.map((k,i)=>[k,i]));return [...items].sort((a,b)=>(rank.get(a.signal.key)??Infinity)-(rank.get(b.signal.key)??Infinity));}
