import {useEffect,useRef,useState,type ReactNode} from "react";
import type {Map as LMap,LayerGroup,Marker} from "leaflet";
import {attachBaseMap,type TileStatus} from "./baseMap";
import {Button} from "@/components/ui/button";
import {canonical} from "../programacao/validation";
import {initialVisual,infer,markerHtml,type Movement} from "./MapaMovimentos";
import {movementColor,zoomFactor,labelHtml} from "./mapVisual";
import type {NetworkSignal} from "./network";
const num=(v:unknown,f:number)=>typeof v==="number"&&Number.isFinite(v)?v:f;
export function MapaRede({items,time,onEdit,controls}:{items:NetworkSignal[];time:number;onEdit:(key:string)=>void;controls?:ReactNode}){
 const host=useRef<HTMLDivElement>(null),map=useRef<LMap|null>(null),layer=useRef<LayerGroup|null>(null);
 const tiles=useRef<ReturnType<typeof attachBaseMap>|null>(null);
 const [tileStatus,setTileStatus]=useState<TileStatus>("loading");
 const [full,setFull]=useState(false);
 function toggleFull(){setFull(v=>!v);}
 useEffect(()=>{if(!full)return;const key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!document.querySelector('[role="dialog"][data-state="open"]')){e.preventDefault();e.stopPropagation();setFull(false);}};window.addEventListener("keydown",key,true);return()=>window.removeEventListener("keydown",key,true);},[full]);

 const refs=useRef<Record<string,Marker>>({});
 const live=useRef({items,time});live.current={items,time};
 const [lib,setLib]=useState<typeof import("leaflet")|null>(null),[error,setError]=useState(""),[scale,setScale]=useState(1);
 const points=items.flatMap(item=>{const a=item.signal.latitude,b=item.signal.longitude,lat=Number(a.replace(",",".")),lng=Number(b.replace(",","."));return a.trim()&&b.trim()&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&(lat!==0||lng!==0)?[{item,lat,lng}]:[];});
 const geometry=canonical(points.map(({item,lat,lng})=>({signal:item.signal,groups:item.groups,planId:item.plan.planId,lat,lng})));
 useEffect(()=>{let active=true;import("leaflet").then(L=>{if(!active||!host.current)return;const m=L.map(host.current,{fadeAnimation:false,zoomAnimation:false}).setView([-8.05428,-34.8813],13);map.current=m;layer.current=L.layerGroup().addTo(m);tiles.current=attachBaseMap(L,m,setTileStatus);setLib(L);}).catch(()=>{if(active)setError("NÃO FOI POSSÍVEL CARREGAR O MAPA.");});return()=>{active=false;tiles.current?.dispose();tiles.current=null;map.current?.remove();map.current=null;layer.current=null;};},[]);
 const boundsKey=canonical(points.map(p=>[p.lat,p.lng]));
 function centralizar(){
 const m=map.current;if(!lib||!m||!points.length)return;
 m.stop();m.invalidateSize({pan:true,animate:false});
 if(points.length===1){const point=points[0]!;m.setView([point.lat,point.lng],18,{animate:false});}
 else m.fitBounds(lib.latLngBounds(points.map(p=>[p.lat,p.lng] as [number,number])),{padding:[40,40],maxZoom:18,animate:false});
 }
 useEffect(()=>{centralizar();},[lib,boundsKey]);
 useEffect(()=>{
 const el=host.current,m=map.current;if(!el||!m||!lib)return;
 let frame=0,settled=0;
 const resize=()=>{if(el.clientWidth&&el.clientHeight)m.invalidateSize({pan:true,animate:false});};
 const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(resize);};
 const observer=new ResizeObserver(schedule);observer.observe(el);schedule();
 // Reset the projected tile grid after the fullscreen layout has settled.
 // Keep the current geographic center and zoom; do not reset to the initial city view.
 settled=window.setTimeout(()=>{if(!el.clientWidth||!el.clientHeight)return;resize();const center=m.getCenter(),zoom=m.getZoom();m.stop();m.setView(center,zoom,{reset:true,animate:false});},180);
 return()=>{observer.disconnect();cancelAnimationFrame(frame);window.clearTimeout(settled);};
 },[lib,full]);
 useEffect(()=>{
 if(!lib||!map.current||!layer.current)return;
 const L=lib,m=map.current,l=layer.current;
 function draw(){l.clearLayers();refs.current={};for(const {item,lat,lng} of points){
 const pos=initialVisual(item.signal,item.plan,item.groups),anchor=m.project([lat,lng],18),factor=zoomFactor(m.getZoom(),scale);
 const at=(x:number,y:number)=>m.unproject(anchor.add(L.point(x-120,y-120)),18);
 for(const g of item.groups){const id=String(g.id??""),v=pos[id]??{},size=40*Math.max(.2,Math.min(5,num(v["scale"],1)));const marker=L.marker(at(num(v["x"],100)+size/2,num(v["y"],100)+size/2),{icon:L.divIcon({className:"network-movement",html:markerHtml((v["tipo"] as Movement)??infer(g),movementColor(g,item.plan,live.current.time,live.current.items.find(x=>x.signal.key===item.signal.key)?.offset??item.offset),id,num(v["r"],0),false),iconSize:[size*factor,size*factor],iconAnchor:[size*factor/2,size*factor/2]}),title:item.signal.id+" — "+id}).addTo(l);marker.on("click",()=>onEdit(item.signal.key));refs.current[item.signal.key+"/"+id]=marker;}
 const label=pos["label_pos"]??{},lf=factor*Math.max(.2,Math.min(5,num(label.scale,1)));L.marker(at(num(label.x,100),num(label.y,110)),{icon:L.divIcon({className:"network-label",html:labelHtml(item.signal.id,num(label.r,0)),iconSize:[40*lf,22*lf],iconAnchor:[0,0]})}).addTo(l).on("click",()=>onEdit(item.signal.key));
 }}
 draw();m.on("zoomend",draw);return()=>{m.off("zoomend",draw);};
 },[lib,geometry,scale]);
 useEffect(()=>{for(const item of items){const pos=initialVisual(item.signal,item.plan,item.groups);for(const g of item.groups){const id=String(g.id??""),v=pos[id]??{},el=refs.current[item.signal.key+"/"+id]?.getElement();if(!el)continue;const color=movementColor(g,item.plan,time,item.offset);el.innerHTML=markerHtml((v["tipo"] as Movement)??infer(g),color,id,num(v["r"],0),false);}}},[lib,geometry,scale,items,time]);
 return <div data-map-expanded={full?"true":undefined} className={full?"fixed inset-0 z-40 bg-background p-4 overflow-auto flex flex-col gap-2":"space-y-2"}><div className="flex flex-wrap gap-2 items-center"><Button size="sm" variant="outline" onClick={toggleFull}>{full?"Sair da tela cheia":"Tela cheia"}</Button><label className="text-xs flex gap-2 items-center">ESCALA<input type="range" min=".2" max="3" step=".1" value={scale} onChange={e=>setScale(Number(e.target.value))}/></label><span className="text-xs">{points.length}/{items.length} SEMÁFOROS NO MAPA</span></div>{controls&&<div className="shrink-0">{controls}</div>}{error&&<p role="alert">{error}</p>}<div className="flex items-center gap-2 text-xs"><span role="status">{tileStatus==="loading"?"CARREGANDO RUAS DO MAPA...":tileStatus==="error"?"FALHA NO CARREGAMENTO DAS RUAS. VERIFIQUE A CONEXÃO.":"MAPA CARREGADO"}</span><Button size="sm" variant="outline" onClick={()=>{map.current?.invalidateSize({pan:true});tiles.current?.reload();}}>Recarregar mapa</Button><Button size="sm" variant="outline" disabled={!lib||!points.length} onClick={centralizar} title="Enquadrar todos os semáforos carregados">Centralizar</Button></div><div ref={host} className={"relative isolate overflow-hidden z-0 w-full rounded border "+(full?"flex-1 min-h-[240px]":"h-[560px]")}/></div>;
}
