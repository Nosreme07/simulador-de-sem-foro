import type {Grupo,Plano} from "../programacao/model";
import type {VisualConfig} from "./MapaMovimentos";
export type Signal={key:string;id:string;endereco:string;subarea:string;grupos:Grupo[];latitude:string;longitude:string;visual:VisualConfig;legacy:Record<string,VisualConfig>};
export type NetworkSignal={signal:Signal;plan:Plano;groups:Grupo[];offset:number};
export const keyPlan=(v:unknown)=>{const s=String(v).trim().toUpperCase().replace(/^(PLANO|MODO)\s+/,"");return /^\d+$/.test(s)?String(Number(s)).padStart(2,"0"):s;};
export const isSpecial=(p:Plano)=>["PISCANTE","APAGADO"].includes(keyPlan(p.planId));
export const validCycle=(p:Plano)=>Number.isSafeInteger(p.tc)&&p.tc!>0&&p.tc!<=3600;
export const normalizeOffset=(n:number,tc:number)=>((Math.round(n)%tc)+tc)%tc;
export function draggedOffset(initial:number,delta:number,width:number,tc:number){return normalizeOffset(initial+delta*tc/Math.max(1,width),tc);}
