export type RecordData=Record<string,unknown>;
export type Entry={key:string;data:RecordData};
const obj=(v:unknown):RecordData=>v&&typeof v==="object"&&!Array.isArray(v)?v as RecordData:{};
const arr=(v:unknown):RecordData[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==="object"&&!Array.isArray(x)):[]; 
const str=(v:unknown)=>String(v??"").trim();
const finite=(v:unknown)=>str(v)!==""&&Number.isFinite(Number(str(v).replace(",",".")));
const special=(p:RecordData)=>p.type==="special"||["PISCANTE","APAGADO"].includes(str(p.planId).toUpperCase());
function timestamp(v:unknown){try{const d=(v as {toDate?:()=>Date})?.toDate?.();return d instanceof Date&&Number.isFinite(d.getTime())?d.getTime():0;}catch{return 0;}}
export function summarize(signals:Entry[],programs:Entry[],areas:Entry[]){
 const byKey=new Map(programs.map(p=>[p.key,p.data]));
 const knownAreas=new Set(areas.map(a=>str(a.data.nome).toUpperCase()).filter(Boolean));
 const rows=signals.map(({key,data:s})=>{
  const p=byKey.get(key)??{},plans=arr(p.planos),groups=arr(s.grupos).length?arr(s.grupos):arr(p.grupos);
  const identified=groups.length>0&&groups.every(g=>str(g.id)&&str(g.nome??g.name??g.phase));
  const visual=obj(s.posicoesVisuais);
  const positioned=identified&&groups.every(g=>{const pos=obj(visual[str(g.id)]);return typeof pos.x==="number"&&Number.isFinite(pos.x)&&typeof pos.y==="number"&&Number.isFinite(pos.y);});
  const lat=s.latitude??s.lat??s.Latitude,lng=s.longitude??s.lng??s.Longitude;
  const coordinates=finite(lat)&&finite(lng)&&Math.abs(Number(str(lat).replace(",",".")))<=90&&Math.abs(Number(str(lng).replace(",",".")))<=180&&!(Number(str(lat).replace(",","."))===0&&Number(str(lng).replace(",","."))===0);
  const area=str(s.subarea)||"SEM SUBÁREA";
  const regular=plans.filter(x=>!special(x));
  const programmed=regular.length>0;
  const schedule=Object.values(obj(p.agendamento)).some(v=>Array.isArray(v)&&v.length>0);
  const issues=[!programmed?"SEM PLANO REGULAR":"",!identified?"GRUPOS NÃO IDENTIFICADOS":"",!positioned?"POSIÇÕES NÃO CONFIGURADAS":"",!coordinates?"COORDENADAS INVÁLIDAS":"",!knownAreas.has(area.toUpperCase())?"SEM SUBÁREA CADASTRADA":"",!schedule?"SEM AGENDAMENTO":""].filter(Boolean);
  return {key,id:str(s.id)||key,endereco:str(s.endereco),area,programmed,identified,positioned,coordinates,schedule,plans:plans.length,regular:regular.length,issues,updated:timestamp(p.ultima_atualizacao),author:str(p.usuario_edicao),reason:str(p.motivo_edicao)};
 });
 rows.sort((a,b)=>a.id.localeCompare(b.id,"pt-BR",{numeric:true}));
 return {rows,total:rows.length,areas:knownAreas.size,programmed:rows.filter(r=>r.programmed).length,identified:rows.filter(r=>r.identified).length,positioned:rows.filter(r=>r.positioned).length,plans:rows.reduce((n,r)=>n+r.plans,0),regular:rows.reduce((n,r)=>n+r.regular,0),pending:rows.filter(r=>r.issues.length).length,recent:rows.filter(r=>r.updated>0).sort((a,b)=>b.updated-a.updated).slice(0,8)};
}
