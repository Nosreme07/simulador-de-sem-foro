import {tempos,type Grupo} from "../programacao/model";
export function nextCopyId(id:string,used:string[]){const base=id.split("_C")[0];let k=base+"_C",n=1;while(used.includes(k))k=base+"_C"+n++;return k;}
export function validTimes(g:Grupo,tc:number){const a=tempos(g,tc);return Number.isSafeInteger(tc)&&tc>0&&Object.values(a).every(n=>Number.isSafeInteger(n)&&n>=0)&&a.start<tc&&a.verde+a.piscante+a.amarelo+a.geral<=tc;}

// Copies are visual aliases, not independent timing groups. Legacy IDs encode the root.
export function copySource(id:string){return id.replace(/(?:_C\d*)+$/i,"");}
export function linkedGroups(groups:Grupo[],visual:Record<string,{isSimulatedDuplicate?:boolean;sourceGroupId?:unknown;realName?:string}>):Grupo[]{
 const originals=groups.filter(g=>!visual[String(g.id)]?.isSimulatedDuplicate).map(g=>({...g,nome:visual[String(g.id)]?.realName??g.nome??g.name??g.phase??""}));
 const byId=new Map(originals.map(g=>[String(g.id),g]));
 const copies=Object.entries(visual).flatMap(([id,v])=>{
 if(!v.isSimulatedDuplicate)return [];
 const source=byId.get(copySource(typeof v.sourceGroupId==="string"?v.sourceGroupId:id));
 return source?[{...source,id,nome:v.realName??(source.nome??source.id)+" (CÓPIA)"}]:[];
 });
 return [...originals,...copies];
}
