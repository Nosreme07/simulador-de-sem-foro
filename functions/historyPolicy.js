const days=["seg","ter","qua","qui","sex","sab","dom"];
const key=v=>{const s=String(v??"").trim().toUpperCase().replace(/^(PLANO|MODO)\s+/,"");return /^\d+$/.test(s)?String(Number(s)).padStart(2,"0"):s;};
const canon=v=>JSON.stringify(v,(_,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
function content(d){return {grupos:d.grupos??[],planos:d.planos??[],agendamento:d.agendamento??{},observacoes:d.observacoes??""};}
function restorePayload(version,currentGroups){
 const d=content(version);
 const signature=gs=>gs.map(g=>[String(g.id??""),String(g.nome??g.name??g.phase??"")]).sort((a,b)=>a[0].localeCompare(b[0]));
 if(!Array.isArray(d.grupos)||!Array.isArray(currentGroups)||canon(signature(d.grupos))!==canon(signature(currentGroups)))throw Error("Os grupos atuais diferem dos históricos. Restauração bloqueada.");
 if(!Array.isArray(d.planos)||!d.agendamento||typeof d.agendamento!=="object"||Array.isArray(d.agendamento)||typeof d.observacoes!=="string")throw Error("Versão inválida.");
 const ids=new Set(),groupIds=new Set(currentGroups.map(g=>String(g.id)));
 const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
 for(const p of d.planos){
 const id=key(p.planId);if(!id||ids.has(id))throw Error("Identificação de plano inválida.");ids.add(id);
 if(["PISCANTE","APAGADO"].includes(id))continue;
 if(p.type==="special"||!/^\d+$/.test(id))throw Error("Modo desconhecido.");
 const tc=p.tc??120;if(!integer(tc,1,3600)||!integer(p.offset??0,0,tc-1)||!Array.isArray(p.groups)||!p.groups.length)throw Error("Ciclo, defasagem ou grupos inválidos.");
 const seen=new Set();
 for(const g of p.groups){const gid=String(g.id??"");if(!groupIds.has(gid)||seen.has(gid))throw Error("Grupo inválido.");seen.add(gid);const start=g.start??0,green=g.verde??(g.end!==undefined?((g.end-start)%tc+tc)%tc:0),times=[green,g.vmPiscante??0,g.yellow??3,g.allRed??2];if(!integer(start,0,tc-1)||!integer(g.stage??1,1,3600)||times.some(t=>!integer(t,0,tc))||times.reduce((a,b)=>a+b,0)>tc)throw Error("Tempos inválidos.");}
 if(seen.size!==groupIds.size)throw Error("Plano não contém todos os grupos atuais.");
 }
 for(const [day,events] of Object.entries(d.agendamento)){if(!days.includes(day)||!Array.isArray(events))throw Error("Agendamento inválido.");const hours=new Set();for(const e of events){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.hora)||hours.has(e.hora)||!ids.has(key(e.nomePlano)))throw Error("Horário ou plano inválido.");hours.add(e.hora);}}
 return {...d,grupos:currentGroups};
}
module.exports={content,restorePayload,canon};
