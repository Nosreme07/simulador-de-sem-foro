import {collection,doc,getDocs,query,where,runTransaction,type Transaction} from "firebase/firestore";
import {firebaseClient} from "@/integrations/firebase/client";
export const NO_AREA="SEM SUBÁREA";
export const areaName=(v:string)=>v.trim().toUpperCase();
export function validAreaName(v:string){const n=areaName(v);return !!n&&n!==NO_AREA&&n.length<=150;}
type Area={key:string;nome:string};
type Signal={key:string;subarea:string};
async function assertAdmin(tx:Transaction){
 const {db,auth}=firebaseClient();const user=auth.currentUser;if(!user)throw Error("Sessão encerrada.");
 const u=(await tx.get(doc(db,"usuarios",user.uid))).data();
 if(!u||String(u.status??"ATIVO").toUpperCase()!=="ATIVO"||!["admin","administrador"].includes(String(u.perfil).trim().toLowerCase()))throw Error("Somente administradores podem gerenciar subáreas.");
}
export async function moveSignal(signal:Signal,target:Area,remove=false){
 const {db}=firebaseClient();const ref=doc(db,"semaforos",signal.key),prog=doc(db,"programacao",signal.key),area=doc(db,"subareas",target.key);
 await runTransaction(db,async tx=>{
  await assertAdmin(tx);
  const [s,p,a]=await Promise.all([tx.get(ref),tx.get(prog),tx.get(area)]);
  if(!a.exists()||a.data().nome!==target.nome)throw Error("A subárea mudou. Reabra o gerenciamento.");
  if(!s.exists()||String(s.data().subarea??NO_AREA)!==signal.subarea)throw Error("O vínculo mudou. Confira novamente.");
  if(remove&&signal.subarea!==target.nome)throw Error("Semáforo não pertence a esta subárea.");
  const next=remove?NO_AREA:target.nome;
  tx.update(ref,{subarea:next});if(p.exists())tx.update(prog,{subarea:next});
 });
}
export async function changeArea(target:Area,newName:string|null){
 const {db}=firebaseClient();const next=newName===null?NO_AREA:areaName(newName);
 if(newName!==null&&!validAreaName(next))throw Error("Nome inválido.");
 if(newName!==null&&next===target.nome)return;
 const [allAreas,sems,progs]=await Promise.all([getDocs(collection(db,"subareas")),getDocs(query(collection(db,"semaforos"),where("subarea","==",target.nome))),getDocs(query(collection(db,"programacao"),where("subarea","==",target.nome)))]);
 if(allAreas.docs.some(d=>d.id!==target.key&&areaName(String(d.data().nome??""))===areaName(target.nome)))throw Error("Existem subáreas duplicadas com este nome. Revise os cadastros antes de continuar.");
 if(newName!==null&&allAreas.docs.some(d=>d.id!==target.key&&areaName(String(d.data().nome??""))===next))throw Error("Já existe uma subárea com este nome.");
 const keys=[...new Set([...sems.docs.map(d=>d.id),...progs.docs.map(d=>d.id)])];
 // Bound the transaction; never perform a partial rename/delete.
 if(keys.length>200)throw Error("Mais de 200 vínculos. Operação não realizada. Desvincule em etapas antes de continuar.");
 const ref=doc(db,"subareas",target.key);
 await runTransaction(db,async tx=>{
  await assertAdmin(tx);
  const current=await tx.get(ref);
  if(!current.exists()||current.data().nome!==target.nome)throw Error("A subárea mudou. Reabra o gerenciamento.");
  const pairs=await Promise.all(keys.map(async key=>({key,s:await tx.get(doc(db,"semaforos",key)),p:await tx.get(doc(db,"programacao",key))})));
  for(const {s,p} of pairs){
   const sa=s.exists()?String(s.data().subarea??NO_AREA):null;
   const pa=p.exists()?String(p.data().subarea??NO_AREA):null;
   if(sa===target.nome){tx.update(s.ref,{subarea:next});if(p.exists())tx.update(p.ref,{subarea:next});}
   else if(pa===target.nome&&sa!==null){tx.update(p.ref,{subarea:sa});}
   else if(pa===target.nome){tx.update(p.ref,{subarea:next});}
  }
  if(newName===null)tx.delete(ref);else tx.update(ref,{nome:next});
 });
}
