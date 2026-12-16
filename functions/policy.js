function operator(v){return !!v&&String(v.perfil).trim().toUpperCase()==="OPERADOR";}
function validate(v,actor){
 if(!v||!["create","edit","disable","enable","reset","delete"].includes(v.action))throw Error("Operação inválida.");
 const d={action:v.action};
 if(v.action!=="create"){if(typeof v.uid!=="string"||!v.uid||v.uid.length>128||v.uid.includes("/")||v.uid===actor)throw Error("Conta inválida ou protegida.");d.uid=v.uid;}
 if(["create","edit"].includes(v.action)){if(typeof v.nome!=="string"||!v.nome.trim()||v.nome.length>150)throw Error("Nome inválido.");d.nome=v.nome.trim().toUpperCase();}
 if(v.action==="create"){
  if(!["ADMIN","OPERADOR"].includes(v.perfil)||!["ATIVO","INATIVO"].includes(v.status))throw Error("Perfil ou situação inválida.");
  d.perfil=v.perfil;d.status=v.status;
 }
 if(v.action==="create"){if(typeof v.email!=="string"||v.email.length>254||!/^\S+@\S+\.\S+$/.test(v.email))throw Error("E-mail inválido.");d.email=v.email.trim().toLowerCase();}
 if(["create","reset"].includes(v.action)){if(typeof v.password!=="string"||v.password.length<12||v.password.length>128||!/[a-z]/.test(v.password)||!/[A-Z]/.test(v.password)||!/[0-9]/.test(v.password)||! /[^a-zA-Z0-9]/.test(v.password))throw Error("Senha: mínimo 12 caracteres, maiúscula, minúscula, número e símbolo.");d.password=v.password;}
 return d;
}
module.exports={operator,validate};
