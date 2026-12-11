export type Grupo = {id?: string; nome?: string; name?: string; phase?: string; stage?: number; start?: number; verde?: number; end?: number; vmPiscante?: number; yellow?: number; allRed?: number};
export type Plano = {planId: string; type?: string; tc?: number; offset?: number; groups?: Grupo[]};
export type Fase = "verde" | "piscante" | "amarelo" | "vermelho" | "apagado";
export const mod = (n:number,tc:number) => ((n%tc)+tc)%tc;
export function tempos(g:Grupo,tc:number) {
  const start=g.start??0;
  return {start, verde:g.verde??(g.end!==undefined&&tc>0?mod(g.end-start,tc):0), piscante:g.vmPiscante??0, amarelo:g.yellow??3, geral:g.allRed??2};
}
export function fase(g:Grupo,tc:number,t:number):Fase {
  if(!Number.isSafeInteger(tc)||tc<=0)return "apagado";
  const a=tempos(g,tc);
  if(Object.values(a).every(v=>v===0))return "apagado";
  const elapsed=mod(t-a.start,tc);
  if(elapsed<a.verde)return "verde";
  if(elapsed<a.verde+a.piscante)return "piscante";
  if(elapsed<a.verde+a.piscante+a.amarelo)return "amarelo";
  return "vermelho";
}
export function segmentos(g:Grupo,tc:number) {
  if(!Number.isSafeInteger(tc)||tc<=0||tc>3600)return [];
  const result:{inicio:number; fim:number; fase:Fase}[]=[];
  for(let t=0;t<tc;t++){
    const f=fase(g,tc,t),last=result[result.length-1];
    if(last&&last.fase===f)last.fim=t+1;
    else result.push({inicio:t,fim:t+1,fase:f});
  }
  return result;
}
