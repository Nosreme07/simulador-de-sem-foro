import {initialVisual,infer,shape,type VisualConfig,type Movement} from "../simulador/MapaMovimentos";
import {movementColor} from "../simulador/mapVisual";
import type {Grupo,Plano} from "./model";
export type MapSignal={key:string;id:string;endereco:string;subarea:string;latitude:string;longitude:string;visual:VisualConfig;legacy:Record<string,VisualConfig>};
const num=(v:unknown,f:number)=>typeof v==="number"&&Number.isFinite(v)?v:f;
function loadImage(url:string,cors=false):Promise<HTMLImageElement>{
 return new Promise((resolve,reject)=>{const img=new Image();if(cors){img.crossOrigin="anonymous";img.referrerPolicy="strict-origin-when-cross-origin";}const timer=window.setTimeout(()=>{img.onload=null;img.onerror=null;reject(Error("Tempo limite ao carregar imagem do mapa."));},12000);img.onload=()=>{clearTimeout(timer);resolve(img);};img.onerror=()=>{clearTimeout(timer);reject(Error("Não foi possível carregar imagem do mapa."));};img.src=url;});
}
const xml=(s:string)=>s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]??""));
export async function gerarMapaFicha(sem:MapSignal,plan:Plano,groups:Grupo[]){
 const lat=Number(sem.latitude.replace(",",".")),lng=Number(sem.longitude.replace(",","."));
 if(!sem.latitude.trim()||!sem.longitude.trim()||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85.05112878||Math.abs(lng)>180||(!lat&&!lng))throw Error("Sem coordenadas válidas no Acervo.");
 const L=await import("leaflet"),zoom=19,w=780,h=500,factor=2;
 const center=L.CRS.EPSG3857.latLngToPoint(L.latLng(lat,lng),zoom),x0=Math.round(center.x-w/2),y0=Math.round(center.y-h/2);
 const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext("2d");if(!ctx)throw Error("Canvas indisponível.");
 const jobs:Promise<void>[]=[];
 for(let x=Math.floor(x0/256);x<=Math.floor((x0+w-1)/256);x++)for(let y=Math.floor(y0/256);y<=Math.floor((y0+h-1)/256);y++){
 const tx=((x%2**zoom)+2**zoom)%2**zoom;if(y<0||y>=2**zoom)throw Error("Coordenadas fora do mapa.");
 jobs.push(loadImage("https://tile.openstreetmap.org/"+zoom+"/"+tx+"/"+y+".png",true).then(img=>{ctx.drawImage(img,x*256-x0,y*256-y0,256,256);}));
 }
 await Promise.all(jobs);
 const visual=initialVisual(sem,plan,groups);
 const all=[...groups,...Object.entries(visual).filter(([id,v])=>v.isSimulatedDuplicate&&!groups.some(g=>String(g.id)===id)).map(([id,v])=>({id,nome:v.realName??id,start:v.start??0,verde:v.verde??0,vmPiscante:v.vmPiscante??0,yellow:v.yellow??0} as Grupo))];
 const sx=(x:number)=>center.x-x0+(x-120)*factor,sy=(y:number)=>center.y-y0+(y-120)*factor;
 for(const g of all){
 const id=String(g.id??"");if(!id)continue;const v=visual[id]??{},size=40*Math.max(.2,Math.min(5,num(v.scale,1))),r=num(v.r,0);
 const type=(["frente","esquerda","direita","pedestre","ciclista"].includes(String(v.tipo))?v.tipo:infer(g)) as Movement;
 const pg=plan.groups?.find(a=>a.id===g.id)??g;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 40 40">'+shape(type,movementColor(pg,plan,0,plan.offset??0))+'<text x="20" y="26" text-anchor="middle" font-size="9" font-weight="bold" fill="white" stroke="#172333" stroke-width=".4" paint-order="stroke">'+xml(id)+'</text></svg>';
 const img=await loadImage("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg));ctx.save();ctx.translate(sx(num(v.x,100)+size/2),sy(num(v.y,100)+size/2));ctx.rotate(r*Math.PI/180);ctx.drawImage(img,-size*factor/2,-size*factor/2,size*factor,size*factor);ctx.restore();
 }
 const label=visual.label_pos??{},scale=Math.max(.2,Math.min(5,num(label.scale,1)))*factor;
 ctx.save();ctx.translate(sx(num(label.x,100)),sy(num(label.y,110)));ctx.rotate(num(label.r,0)*Math.PI/180);ctx.scale(scale,scale);ctx.fillStyle="white";ctx.strokeStyle="#172333";ctx.lineWidth=1;ctx.fillRect(0,0,40,22);ctx.strokeRect(0,0,40,22);ctx.fillStyle="#172333";ctx.font="bold 11px Arial";ctx.textAlign="center";ctx.fillText(sem.id,20,15);ctx.restore();
 ctx.font="12px Arial";ctx.textAlign="right";const attribution="© OpenStreetMap contributors";const tw=ctx.measureText(attribution).width;ctx.fillStyle="rgba(255,255,255,.95)";ctx.fillRect(w-tw-12,h-19,tw+12,19);ctx.fillStyle="#172333";ctx.fillText(attribution,w-6,h-5);
 return canvas.toDataURL("image/png");
}
