import {serverTimestamp,type DocumentData} from "firebase/firestore";
import {firebaseClient} from "@/integrations/firebase/client";
import type {Group} from "./GroupFields";
export function syncGroups(saved:DocumentData,grupos:Group[],subarea:string,motivo:string){
 const plans=Array.isArray(saved["planos"])?saved["planos"]:[];
 const names=new Map(grupos.map(g=>[g.id,g.nome]));
 const planos=plans.map(plan=>{
  if(plan.type==="special"||["PISCANTE","APAGADO"].includes(String(plan.planId).toUpperCase()))return plan;
  const rows=Array.isArray(plan.groups)?plan.groups:[];
  const next=rows.map((g:Record<string,unknown>)=>names.has(String(g["id"]))?{...g,nome:names.get(String(g["id"])),name:names.get(String(g["id"])),phase:names.get(String(g["id"]))}:g);
  for(const g of grupos)if(!next.some((r:Record<string,unknown>)=>String(r["id"])===g.id))next.push({id:g.id,nome:g.nome,name:g.nome,phase:g.nome,stage:1,start:0,verde:0,vmPiscante:0,yellow:0,allRed:0});
  return {...plan,groups:next};
 });
 const user=firebaseClient().auth.currentUser;
 return {subarea,grupos,planos,ultima_atualizacao:serverTimestamp(),motivo_edicao:motivo,usuario_edicao:user?.displayName||user?.email||"USUÁRIO AUTENTICADO",usuario_edicao_uid:user?.uid??""};
}
export function renameVisual(visual:unknown,groups:Group[]){
 if(!visual||typeof visual!=="object"||Array.isArray(visual))return visual;
 const names=new Map(groups.map(g=>[g.id,g.nome]));
 return Object.fromEntries(Object.entries(visual).map(([id,v])=>[id,names.has(id)&&v&&typeof v==="object"?{...v,realName:names.get(id)}:v]));
}
