import { tempos, type Plano } from "./model";
import type { Evento } from "./Programacao";
export const planOptions=[...Array.from({length:15},(_,i)=>String(i+1).padStart(2,"0")),"PISCANTE","APAGADO"];
export const eventPlan=(v:string)=>String(v).replace(/^(PLANO|MODO)\s+/i,"").trim();
export function canonical(v:unknown):string {
  if(v===null||typeof v!=="object")return JSON.stringify(v)??"undefined";
  if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";
  const o=v as Record<string,unknown>;
  if(typeof o["toJSON"]==="function")return canonical((o["toJSON"] as ()=>unknown).call(v));
  return "{"+Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+canonical(o[k])).join(",")+"}";
}
export function validateProgramming(plans:Plano[],agenda:Record<string,Evento[]>):string[]{
  const errors:string[]=[];
  const ids=new Set<string>();
  const integer=(v:number,min:number,max:number)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  for(const p of plans){
    const id=String(p.planId);
    if(ids.has(id))errors.push("Plano duplicado: "+id);ids.add(id);
    if(p.type==="special")continue;
    const tc=p.tc??120,offset=p.offset??0;
    if(!integer(tc,1,3600)||!integer(offset,0,tc-1)){errors.push("Plano "+id+": ciclo ou defasagem inválidos.");continue;}
    if(!p.groups?.length)errors.push("Plano "+id+": não possui grupos.");
    for(const g of p.groups??[]){
      const t=tempos(g,tc);
      if(!integer(g.stage??1,1,3600)||!integer(t.start,0,tc-1)||![t.verde,t.piscante,t.amarelo,t.geral].every(v=>integer(v,0,tc))||t.verde+t.piscante+t.amarelo+t.geral>tc)errors.push("Plano "+id+", grupo "+g.id+": tempos inválidos ou superiores ao ciclo.");
    }
  }
  for(const [day,events] of Object.entries(agenda)){
    if(!Array.isArray(events)){errors.push("Agendamento inválido: "+day);continue;}
    const hours=new Set<string>();
    for(const e of events){
      if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.hora)||hours.has(e.hora)||!ids.has(eventPlan(e.nomePlano)))errors.push("Agendamento inválido: "+day+" "+e.hora);
      hours.add(e.hora);
    }
  }
  return errors;
}

// Rename only regular plans. Preserve timings, all other metadata and linked schedule entries.
export function renameRegularPlan(plans:Plano[],agenda:Record<string,Evento[]>,from:string,to:string){
 const normalize=(id:string)=>/^\d+$/.test(id)?String(Number(id)).padStart(2,"0"):id.toUpperCase();
 const source=plans.find(p=>String(p.planId)===from);
 if(!source||source.type==="special"||!/^\d+$/.test(from)||!planOptions.includes(to)||!/^\d+$/.test(to)||plans.some(p=>normalize(String(p.planId))===normalize(to)))throw Error("Selecione uma identificação regular disponível.");
 const next=plans.map(p=>p===source?{...p,planId:to}:p);
 const schedule=Object.fromEntries(Object.entries(agenda).map(([day,events])=>[day,events.map(event=>normalize(eventPlan(event.nomePlano))===normalize(from)?{...event,nomePlano:"PLANO "+to}:event)]));
 return {plans:next,agenda:schedule};
}

export function editScheduledEvent(agenda:Record<string,Evento[]>,plans:Plano[],day:string,index:number,hour:string,planId:string){
 const events=agenda[day],original=events?.[index];
 if(!["seg","ter","qua","qui","sex","sab","dom"].includes(day)||!Number.isInteger(index)||index<0||!original)throw Error("Horário não encontrado.");
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(hour))throw Error("Informe um horário válido.");
 const plan=plans.find(p=>String(p.planId)===planId);
 if(!plan)throw Error("Selecione um plano cadastrado.");
 if(events.some((e,i)=>i!==index&&e.hora===hour))throw Error("Já existe um plano neste horário neste dia.");
 const prefix=plan.type==="special"||["PISCANTE","APAGADO"].includes(planId)?"MODO ":"PLANO ";
 return {...agenda,[day]:events.map((e,i)=>i===index?{...e,hora:hour,nomePlano:prefix+planId}:e).sort((a,b)=>a.hora.localeCompare(b.hora))};
}
