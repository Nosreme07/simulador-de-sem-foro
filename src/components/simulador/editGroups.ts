import {tempos,type Grupo} from "../programacao/model";
export function nextCopyId(id:string,used:string[]){const base=id.split("_C")[0];let k=base+"_C",n=1;while(used.includes(k))k=base+"_C"+n++;return k;}
export function validTimes(g:Grupo,tc:number){const a=tempos(g,tc);return Number.isSafeInteger(tc)&&tc>0&&Object.values(a).every(n=>Number.isSafeInteger(n)&&n>=0)&&a.start<tc&&a.verde+a.piscante+a.amarelo+a.geral<=tc;}
