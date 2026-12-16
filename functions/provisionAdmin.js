const {initializeApp,applicationDefault}=require("firebase-admin/app");
const {getAuth}=require("firebase-admin/auth");
const {getFirestore}=require("firebase-admin/firestore");
const readline=require("node:readline/promises");
async function main(){
 const [uid,email]=process.argv.slice(2);
 if(!uid||!email||uid.includes("/"))throw Error("Uso: node provisionAdmin.js UID EMAIL");
 initializeApp({credential:applicationDefault(),projectId:"simulador-ae376"});
 const auth=getAuth(),db=getFirestore();
 const [user,snap]=await Promise.all([auth.getUser(uid),db.doc("usuarios/"+uid).get()]);
 const p=snap.data();
 if(user.disabled||!user.email||user.email.toLowerCase()!==email.toLowerCase()||!p||String(p.email??"").toLowerCase()!==email.toLowerCase()||String(p.status??"").toUpperCase()!=="ATIVO"||!["ADMIN","ADMINISTRADOR"].includes(String(p.perfil??"").toUpperCase()))throw Error("Conta, e-mail, perfil ou status não conferem.");
 const rl=readline.createInterface({input:process.stdin,output:process.stdout});
 try{if(await rl.question("Autorizar gerenciamento de usuários para "+user.email+" no projeto simulador-ae376? Digite AUTORIZAR: ")!=="AUTORIZAR")throw Error("Cancelado.");}finally{rl.close();}
 await auth.setCustomUserClaims(uid,{...user.customClaims,manageUsers:true});
 console.log("Autorização concedida. Saia e entre novamente.");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
