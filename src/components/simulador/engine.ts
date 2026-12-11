import { mod, tempos, type Grupo, type Plano } from "../programacao/model";
export type Estado="verde"|"amarelo"|"vermelho"|"apagado"|"vermelho-piscante"|"amarelo-piscante";
export function estadoGrupo(g:Grupo,p:Plano,t:number,offset=p.offset??0):Estado{
  const id=String(p.planId).trim().toUpperCase();
  if(id==="PISCANTE")return "amarelo-piscante";
  if(id==="APAGADO")return "apagado";
  const tc=p.tc??0;
  if(!Number.isSafeInteger(tc)||tc<=0)return "apagado";
  const a=tempos(g,tc);
  if(a.start===0&&a.verde===0&&a.piscante===0&&a.amarelo===0)return "apagado";
  const elapsed=mod(Math.floor(t)-a.start-offset,tc);
  if(elapsed<a.verde)return "verde";
  if(elapsed<a.verde+a.piscante)return "vermelho-piscante";
  if(elapsed<a.verde+a.piscante+a.amarelo)return "amarelo";
  return "vermelho";
}
export function cicloLocal(p:Plano,t:number,offset=p.offset??0){
  return Number.isSafeInteger(p.tc)&&p.tc!>0?mod(Math.floor(t)-offset,p.tc!):0;
}
