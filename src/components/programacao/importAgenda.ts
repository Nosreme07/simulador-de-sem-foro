import type { Evento } from "./Programacao";
import type { Plano } from "./model";
import { planKey } from "./AgendaSemanal";
export const weekKeys=["seg","ter","qua","qui","sex","sab","dom"];
export function prepareImport(raw:unknown,plans:Plano[],mapping:Record<string,string>={}){
  const errors:string[]=[];
  const missing=new Set<string>();
  const agenda:Record<string,Evento[]>={};
  const available=new Map(plans.map(p=>[planKey(p.planId),p]));
  if(!raw||typeof raw!=="object"||Array.isArray(raw))return {agenda,errors:["AGENDAMENTO INEXISTENTE OU INVÁLIDO."],missing:[],count:0};
  const source=raw as Record<string,unknown>;
  let count=0;
  for(const day of Object.keys(source))if(!weekKeys.includes(day))errors.push("DIA NÃO RECONHECIDO: "+day);
  for(const day of weekKeys){
    const items=source[day]??[];
    if(!Array.isArray(items)){errors.push("AGENDAMENTO INVÁLIDO: "+day.toUpperCase());continue;}
    const hours=new Set<string>();
    agenda[day]=[];
    for(const item of items){
      if(!item||typeof item!=="object"||typeof item.hora!=="string"||typeof item.nomePlano!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(item.hora)){errors.push("HORÁRIO OU PLANO INVÁLIDO: "+day.toUpperCase());continue;}
      if(hours.has(item.hora)){errors.push("HORÁRIO DUPLICADO: "+day.toUpperCase()+" "+item.hora);continue;}
      hours.add(item.hora);
      const k=planKey(item.nomePlano),targetKey=Object.hasOwn(mapping,k)?planKey(mapping[k]??""):k,target=available.get(targetKey);
      if(!target)missing.add(k||"SEM IDENTIFICAÇÃO");
      const name=target?((target.type==="special"||targetKey==="PISCANTE"||targetKey==="APAGADO"?"MODO ":"PLANO ")+String(target.planId)):item.nomePlano.toUpperCase();
      agenda[day].push({...item,hora:item.hora,nomePlano:name});count++;
    }
    agenda[day].sort((a,b)=>a.hora.localeCompare(b.hora));
  }
  if(!count)errors.push("O SEMÁFORO DE ORIGEM NÃO POSSUI HORÁRIOS CADASTRADOS.");
  return {agenda,errors,missing:[...missing],count};
}

// Special modes have no timings. Offer both, but persist only explicitly selected missing modes.
export function specialImportOptions(plans:Plano[]):Plano[]{
 const keys=new Set(plans.map(p=>planKey(p.planId)));
 return [...plans,...["PISCANTE","APAGADO"].filter(k=>!keys.has(k)).map(planId=>({planId,type:"special",tc:0,offset:0,groups:[]}))];
}
export function prepareImportWithModes(raw:unknown,plans:Plano[],mapping:Record<string,string>){
 const choices=specialImportOptions(plans);
 const existing=new Set(plans.map(p=>planKey(p.planId)));
 const mapped=prepareImport(raw,choices,mapping);
 const used=new Set(Object.values(mapped.agenda).flat().map(e=>planKey(e.nomePlano)));
 const addedModes=choices.filter(p=>!existing.has(planKey(p.planId))&&used.has(planKey(p.planId)));
 return {...mapped,addedModes};
}
