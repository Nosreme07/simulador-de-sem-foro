import {estadoGrupo} from "./engine";
import type {Grupo,Plano} from "../programacao/model";
export function movementColor(g:Grupo,p:Plano,t:number,offset:number){
 const state=estadoGrupo(g,p,t,offset),on=Math.floor(t)%2===0;
 return state==="verde"?"#00a651":state==="amarelo"||state==="amarelo-piscante"&&on?"#ffc000":state==="vermelho"||state==="vermelho-piscante"&&on?"#ef4444":"#64748b";
}
export function zoomFactor(zoom:number,scale:number){return Math.pow(2,zoom-18)*scale;}
export function labelHtml(id:string,rotation:number,selected=false){
 const safe=id.replace(/[&<>"']/g,"");
 return '<div style="width:100%;height:100%;transform:rotate('+rotation+'deg);transform-origin:top left;"><svg width="100%" height="100%" viewBox="0 0 40 22"><rect x="1" y="1" width="38" height="20" rx="3" fill="white" stroke="'+(selected?"#2563eb":"#172333")+'"/><text x="20" y="15" font-size="11" font-weight="bold" text-anchor="middle" fill="#172333">'+safe+'</text></svg></div>';
}
