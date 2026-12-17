const {initializeApp}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
const {getFirestore,FieldValue}=require("firebase-admin/firestore");
const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {operator,validate}=require("./policy");
initializeApp();
const db=getFirestore(),auth=getAuth();
exports.manageOperator=onCall({region:"us-central1",maxInstances:5},async request=>{
 const actor=request.auth;
 if(!actor||actor.token.manageUsers!==true)throw new HttpsError("permission-denied","Acesso administrativo não provisionado.");
 const [account,profile]=await Promise.all([auth.getUser(actor.uid),db.doc("usuarios/"+actor.uid).get()]);
 const v=profile.data();
 if(account.disabled||account.customClaims?.manageUsers!==true||!v||String(v.status??"ATIVO").toUpperCase()!=="ATIVO"||!["ADMIN","ADMINISTRADOR"].includes(String(v.perfil).trim().toUpperCase()))throw new HttpsError("permission-denied","Administrador não autorizado.");
 let d;try{d=validate(request.data,actor.uid);}catch(e){throw new HttpsError("invalid-argument",e.message);}
 if(d.action==="create"){
  let created;
  try{
   created=await auth.createUser({email:d.email,password:d.password,displayName:d.nome,disabled:true});
   await db.doc("usuarios/"+created.uid).create({nome:d.nome,email:d.email,perfil:d.perfil,status:d.status,criadoEm:FieldValue.serverTimestamp()});
   if(d.perfil==="ADMIN")await auth.setCustomUserClaims(created.uid,{manageUsers:true});
   if(d.status==="ATIVO")await auth.updateUser(created.uid,{disabled:false});
   return {ok:true};
  }catch(e){if(created){await db.doc("usuarios/"+created.uid).delete().catch(()=>{});await auth.deleteUser(created.uid).catch(()=>{});}throw new HttpsError("failed-precondition",e.code==="auth/email-already-exists"?"E-mail já cadastrado.":"Não foi possível concluir o cadastro. Confira o Firebase antes de repetir.");}
 }
 const ref=db.doc("usuarios/"+d.uid);
 // Serialize operations against the same target. A stale lock requires manual review.
 const lock=db.doc("adminUserLocks/"+d.uid);
 await db.runTransaction(async tx=>{
  const [target,l]=await Promise.all([tx.get(ref),tx.get(lock)]);
  if(l.exists)throw new HttpsError("aborted","Operação em andamento ou pendente de revisão.");
  if(!operator(target.data()))throw new HttpsError("permission-denied","Somente operadores podem ser gerenciados.");
  tx.create(lock,{actor:actor.uid,createdAt:FieldValue.serverTimestamp()});
 });
 try{
  const target=await auth.getUser(d.uid);
  if(target.customClaims?.manageUsers||target.customClaims?.admin||target.customClaims?.superadmin)throw new HttpsError("permission-denied","Conta privilegiada protegida.");
  if(d.action==="edit"){await auth.updateUser(d.uid,{displayName:d.nome});await ref.update({nome:d.nome});}
  if(d.action==="disable"){await auth.updateUser(d.uid,{disabled:true});await auth.revokeRefreshTokens(d.uid);await ref.update({status:"INATIVO"});}
  if(d.action==="enable"){await ref.update({status:"ATIVO"});await auth.updateUser(d.uid,{disabled:false});}
  if(d.action==="reset"){await auth.updateUser(d.uid,{password:d.password});await auth.revokeRefreshTokens(d.uid);}
  if(d.action==="delete"){await auth.updateUser(d.uid,{disabled:true});await auth.revokeRefreshTokens(d.uid);await ref.update({status:"INATIVO"});await auth.deleteUser(d.uid);await ref.delete();}
  await lock.delete();
  return {ok:true};
 }catch(e){if(e instanceof HttpsError){await lock.delete();throw e;}throw new HttpsError("failed-precondition","Operação interrompida. Administrador deve revisar Auth, Firestore e o bloqueio antes de repetir.");}
});

const {onDocumentWrittenWithAuthContext}=require("firebase-functions/v2/firestore");
const {createHash}=require("node:crypto");
const {content,restorePayload,canon}=require("./historyPolicy");
const historyRef=(key)=>db.collection("programacao").doc(key).collection("historico");
// Immutable snapshots; update time makes repeated deliveries idempotent.
// Capture before as a baseline and after as the new version, including Flutter writes.
exports.recordProgrammingHistory=onDocumentWrittenWithAuthContext({document:"programacao/{key}",region:"us-central1",retry:true},async event=>{
 const key=event.params.key,before=event.data?.before,after=event.data?.after;
 if(before?.exists&&after?.exists&&canon(content(before.data()))===canon(content(after.data())))return;
 for(const [snapshot,kind] of [[before,"anterior"],[after,"alteracao"]]){
 if(!snapshot?.exists||!snapshot.updateTime)continue;
 const d=snapshot.data(),stamp=snapshot.updateTime;
 const versionId=createHash("sha256").update(key+":"+stamp.seconds+":"+stamp.nanoseconds).digest("hex");
 const value={dados:content(d),versaoEm:stamp,registradoEm:FieldValue.serverTimestamp(),tipo:kind,subarea:String(d.subarea??""),usuario:String(d.usuario_edicao??""),motivo:String(d.motivo_edicao??""),actorId:kind==="alteracao"?String(event.authId??""):"",actorType:kind==="alteracao"?String(event.authType??""):""};
 try{await historyRef(key).doc(versionId).create(value);}catch(e){if(e.code!==6&&e.code!=="already-exists")throw e;}
 }
});
exports.restoreProgrammingHistory=onCall({region:"us-central1",maxInstances:5},async request=>{
 const actor=request.auth;if(!actor||actor.token.manageUsers!==true)throw new HttpsError("permission-denied","Autorização administrativa não provisionada.");
 const account=await auth.getUser(actor.uid);
 if(account.disabled||account.customClaims?.manageUsers!==true)throw new HttpsError("permission-denied","Conta não autorizada.");
 const {key,versionId,reason,expected}=request.data??{};
 if(typeof key!=="string"||!key||key.includes("/")||key.length>1500||typeof versionId!=="string"||!/^[a-f0-9]{64}$/.test(versionId)||typeof reason!=="string"||!reason.trim()||reason.length>500||typeof expected!=="string")throw new HttpsError("invalid-argument","Dados de restauração inválidos.");
 const ref=db.doc("programacao/"+key);
 await db.runTransaction(async tx=>{
 const [profile,sem,current,version]=await Promise.all([tx.get(db.doc("usuarios/"+actor.uid)),tx.get(db.doc("semaforos/"+key)),tx.get(ref),tx.get(historyRef(key).doc(versionId))]);
 const u=profile.data();
 if(!u||String(u.status??"ATIVO").toUpperCase()!=="ATIVO"||!["ADMIN","ADMINISTRADOR"].includes(String(u.perfil).trim().toUpperCase()))throw new HttpsError("permission-denied","Administrador não autorizado.");
 if(!sem.exists||!current.exists||!version.exists)throw new HttpsError("not-found","Cadastro ou versão não encontrado.");
 const actual=current.data();
 if(canon(content(actual))!==expected)throw new HttpsError("aborted","A programação atual mudou. Reabra o histórico.");
 let restored;try{restored=restorePayload(version.data().dados,sem.data().grupos??[]);}catch(e){throw new HttpsError("failed-precondition",e.message);}
 tx.update(ref,{...restored,subarea:String(sem.data().subarea??"SEM SUBÁREA"),ultima_atualizacao:FieldValue.serverTimestamp(),usuario_edicao:String(u.nome??account.email??actor.uid),usuario_edicao_uid:actor.uid,motivo_edicao:"RESTAURAÇÃO: "+reason.trim(),versao_restaurada:versionId});
 });
 return {ok:true};
});
