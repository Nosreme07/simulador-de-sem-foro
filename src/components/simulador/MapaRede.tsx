import {useEffect,useRef,useState} from "react";
import type {Map as LMap,LayerGroup,Marker} from "leaflet";
import "leaflet/dist/leaflet.css";
import {Button} from "@/components/ui/button";
import {canonical} from "../programacao/validation";
import {initialVisual,infer,markerHtml,type Movement} from "./MapaMovimentos";
import {estadoGrupo} from "./engine";
import type {NetworkSignal} from "./network";
const num=(v:unknown,f:number)=>typeof v==="number"&&Number.isFinite(v)?v:f;
export function MapaRede({items,time,onEdit}:{items:NetworkSignal[];time:number;onEdit:(key:string)=>void}){
 const host=useRef<HTMLDivElement>(null),map=useRef<LMap|null>(null),layer=useRef<LayerGroup|null>(null);
 const refs=useRef<Record<string,Marker>>({});
 const [lib,setLib]=useState<typeof import("leaflet")|null>(null),[error,setError]=useState(""),[full,setFull]=useState(false),[scale,setScale]=useState(1);
 const points=items.flatMap(item=>{const a=item.signal.latitude,b=item.signal.longitude,lat=Number(a.replace(",",".")),lng=Number(b.replace(",","."));return a.trim()&&b.trim()&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&(lat!==0||lng!==0)?[{item,lat,lng}]:[];});
 const geometry=canonical(points.map(({item,lat,lng})=>({signal:item.signal,groups:item.groups,planId:item.plan.planId,lat,lng})));
 useEffect(()=>{let active=true;import("leaflet").then(L=>{if(!active||!host.current)return;const m=L.map(host.current).setView([-8.05428,-34.8813],13);map.current=m;layer.current=L.layerGroup().addTo(m);L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(m);setLib(L);}).catch(()=>{if(active)setError("NÃO FOI POSSÍVEL CARREGAR O MAPA.");});return()=>{active=false;map.current?.remove();map.current=null;layer.current=null;};},[]);
 const boundsKey=canonical(points.map(p=>[p.lat,p.lng]));
 useEffect(()=>{if(!lib||!map.current||!points.length)return;if(points.length===1)map.current.setView([points[0].lat,points[0].lng],18);else map.current.fitBounds(lib.latLngBounds(points.map(p=>[p.lat,p.lng] as [number,number])),{padding:[40,40],maxZoom:18});},[lib,boundsKey]);
 useEffect(()=>{const id=window.setTimeout(()=>map.current?.invalidateSize(),100);return()=>window.clearTimeout(id);},[full]);
 useEffect(()=>{
 if(!lib||!map.current||!layer.current)return;
 const L=lib,m=map.current,l=layer.current;
 function draw(){l.clearLayers();refs.current={};for(const {item,lat,lng} of points){
 const pos=initialVisual(item.signal,item.plan,item.groups),anchor=m.project([lat,lng],18),factor=Math.max(.2,Math.min(5,Math.pow(2,m.getZoom()-18)*scale));
 const at=(x:number,y:number)=>m.unproject(anchor.add(L.point(x-120,y-120)),18);
 for(const g of item.groups){const id=String(g.id??""),v=pos[id]??{},size=40*Math.max(.2,Math.min(5,num(v.scale,1)));const marker=L.marker(at(num(v.x,100)+size/2,num(v.y,100)+size/2),{icon:L.divIcon({className:"network-movement",html:markerHtml((v.tipo as Movement)??infer(g),"#64748b",id,num(v.r,0),false),iconSize:[size*factor,size*factor],iconAnchor:[size*factor/2,size*factor/2]}),title:item.signal.id+" — "+id}).addTo(l);marker.on("click",()=>onEdit(item.signal.key));refs.current[item.signal.key+"/"+id]=marker;}
 const label=pos.label_pos??{};const span=document.createElement("span");span.textContent=item.signal.id;span.style.cssText="background:white;color:#172333;border:1px solid #172333;border-radius:4px;padding:2px 5px;font-weight:bold;white-space:nowrap";L.marker(at(num(label.x,100),num(label.y,110)),{icon:L.divIcon({className:"network-label",html:span,iconSize:[40,20],iconAnchor:[0,0]})}).addTo(l).on("click",()=>onEdit(item.signal.key));
 }}
 draw();m.on("zoomend",draw);return()=>{m.off("zoomend",draw);};
 },[lib,geometry,scale]);
 useEffect(()=>{for(const item of items){const pos=initialVisual(item.signal,item.plan,item.groups);for(const g of item.groups){const id=String(g.id??""),v=pos[id]??{},el=refs.current[item.signal.key+"/"+id]?.getElement();if(!el)continue;const state=estadoGrupo(g,item.plan,time,item.offset),color=state==="verde"?"#00a651":state==="amarelo"?"#ffc000":state==="vermelho"?"#ef4444":state==="vermelho-piscante"&&time%2===0?"#ef4444":state==="amarelo-piscante"&&time%2===0?"#ffc000":"#64748b";el.innerHTML=markerHtml((v.tipo as Movement)??infer(g),color,id,num(v.r,0),false);}}},[lib,geometry,scale,items,time]);
 return <div className={full?"fixed inset-0 z-[60] bg-background p-4":"space-y-2"}><div className="flex flex-wrap gap-2 items-center"><Button size="sm" variant="outline" onClick={()=>setFull(v=>!v)}>{full?"Sair da tela cheia":"Tela cheia"}</Button><label className="text-xs flex gap-2 items-center">ESCALA<input type="range" min=".2" max="3" step=".1" value={scale} onChange={e=>setScale(Number(e.target.value))}/></label><span className="text-xs">{points.length}/{items.length} SEMÁFOROS NO MAPA</span></div>{error&&<p role="alert">{error}</p>}<div ref={host} className={"relative z-0 w-full rounded border "+(full?"h-[85vh]":"h-[560px]")}/></div>;
}
