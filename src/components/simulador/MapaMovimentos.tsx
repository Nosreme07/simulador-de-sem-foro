import {useEffect,useRef,useState} from "react";
import {Button} from "@/components/ui/button";
import {toast} from "sonner";
import type {Map as LMap,Marker,LayerGroup} from "leaflet";
import {attachBaseMap,type TileStatus} from "./baseMap";
import type {Grupo,Plano} from "../programacao/model";
import {canonical} from "../programacao/validation";
import {movementColor,zoomFactor,labelHtml} from "./mapVisual";
import {tempos} from "../programacao/model";
import {nextCopyId,validTimes} from "./editGroups";

const types=["frente","esquerda","direita","pedestre","ciclista"] as const;
export type Movement=typeof types[number];
type Position={x?:number;y?:number;r?:number;scale?:number;tipo?:string;isSimulatedDuplicate?:boolean;realName?:string;start?:number;verde?:number;vmPiscante?:number;yellow?:number;[k:string]:unknown};
export type VisualConfig=Record<string,Position>;
type Signal={key:string;id:string;endereco:string;latitude:string;longitude:string;visual:VisualConfig;legacy:Record<string,VisualConfig>};
const num=(v:unknown,f:number)=>typeof v==="number"&&Number.isFinite(v)?v:f;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function infer(g:Grupo):Movement{const n=(g.nome??g.name??g.phase??"").toLowerCase();return n.includes("ped")?"pedestre":n.includes("cicl")?"ciclista":n.includes("esq")?"esquerda":n.includes("dir")?"direita":"frente";}
export function shape(type:Movement,color:string){
  const stroke="#172333";
  if(type==="pedestre")return '<g stroke="'+stroke+'" stroke-width="7" stroke-linecap="round" fill="none"><path d="M20 15L20 25 12 37M20 25L28 37M20 16L10 23M20 16L30 23"/></g><g stroke="'+color+'" stroke-width="4" stroke-linecap="round" fill="none"><path d="M20 15L20 25 12 37M20 25L28 37M20 16L10 23M20 16L30 23"/></g><circle cx="20" cy="8" r="5" fill="'+color+'" stroke="'+stroke+'"/>';
  if(type==="ciclista")return '<g fill="none" stroke="'+color+'" stroke-width="3"><circle cx="9" cy="29" r="7"/><circle cx="31" cy="29" r="7"/><path d="M9 29L17 17 23 29 9 29M23 29L28 14 31 29M17 17L25 17M25 14H32"/></g><circle cx="23" cy="7" r="4" fill="'+color+'"/>';
  const path=type==="frente"?"M15 37V16H6L20 2 34 16H25V37Z":type==="esquerda"?"M28 37H18V17H12V25L0 12 12 0V7H28Z":"M12 37H22V17H28V25L40 12 28 0V7H12Z";
  return '<path d="'+path+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="1.5" stroke-linejoin="round"/>';
}
export function markerHtml(type:Movement,color:string,id:string,rotation:number,selected:boolean){
  const safe=id.replace(/[&<>"']/g,"");
  return '<div style="width:100%;height:100%;transform:rotate('+rotation+'deg);'+(selected?'outline:2px solid #2563eb;border-radius:4px;':'')+'"><svg width="100%" height="100%" viewBox="0 0 40 40">'+shape(type,color)+'<text x="20" y="26" text-anchor="middle" font-size="9" font-weight="bold" fill="white" stroke="#172333" stroke-width=".4" paint-order="stroke">'+safe+'</text></svg></div>';
}
export function initialVisual(signal:Signal,plan:Plano,groups:Grupo[]){
  const raw=Object.keys(signal.visual).length?signal.visual:signal.legacy["posicoesVisuais_"+plan.planId]??{};
  const next:VisualConfig=structuredClone(raw);
  groups.forEach((g,i)=>{const id=String(g.id??"");if(!id)return;const old=next[id]??{};next[id]={...old,x:num(old.x,100+Math.cos(i*2*Math.PI/Math.max(1,groups.length))*42),y:num(old.y,100+Math.sin(i*2*Math.PI/Math.max(1,groups.length))*42),r:num(old.r,0),scale:num(old.scale,1),tipo:types.includes(old.tipo as Movement)?old.tipo as Movement:infer(g)};});
  next["label_pos"]={...next["label_pos"],x:num(next["label_pos"]?.x,100),y:num(next["label_pos"]?.y,110),r:num(next["label_pos"]?.r,0),scale:num(next["label_pos"]?.scale,1)};
  return next;
}
export function MapaMovimentos({signal,plan,groups,elapsed,offset,onSaved,directSave=false}:{signal:Signal;plan:Plano;groups:Grupo[];elapsed:number;offset:number;directSave?:boolean;onSaved?:(positions:VisualConfig,center:{latitude:string;longitude:string})=>void|Promise<void>}){
  const [editing,setEditing]=useState(true);
  const [selected,setSelected]=useState(String(groups[0]?.id??""));
  const [positions,setPositions]=useState(()=>initialVisual(signal,plan,groups));
  const [appliedPositions,setAppliedPositions]=useState(()=>initialVisual(signal,plan,groups));
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [full,setFull]=useState(false);
  const [globalScale,setGlobalScale]=useState(1);
  const [lib,setLib]=useState<typeof import("leaflet")|null>(null);
  const host=useRef<HTMLDivElement>(null),map=useRef<LMap|null>(null),layer=useRef<LayerGroup|null>(null);
 const tiles=useRef<ReturnType<typeof attachBaseMap>|null>(null);
 const [tileStatus,setTileStatus]=useState<TileStatus>("loading");
 function toggleFull(){setFull(v=>!v);}
 useEffect(()=>{if(!full)return;const key=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();setFull(false);}};window.addEventListener("keydown",key,true);return()=>window.removeEventListener("keydown",key,true);},[full]);

  const markerRefs=useRef<Record<string,Marker>>({});
  const draggingIds=useRef(new Set<string>());
  const live=useRef({plan,elapsed,offset});live.current={plan,elapsed,offset};
  const [center,setCenter]=useState(()=>({latitude:signal.latitude,longitude:signal.longitude}));
  const [aim,setAim]=useState(false);
  const [baseCenter,setBaseCenter]=useState(()=>({latitude:signal.latitude,longitude:signal.longitude}));
  const lat=Number(center.latitude.replace(",",".")),lng=Number(center.longitude.replace(",","."));
  const valid=!!center.latitude.trim()&&!!center.longitude.trim()&&Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&!(lat===0&&lng===0);
  const all=[...groups.filter(g=>!String(g.id).includes("_C")).map(g=>({...g,nome:positions[String(g.id)]?.realName??g.nome??g.name??g.phase??""})), ...Object.entries(positions).filter(([id,v])=>id!=="label_pos"&&v["isSimulatedDuplicate"]).map(([id,v])=>({id,nome:v["realName"]??id,start:v["start"]??0,verde:v["verde"]??0,vmPiscante:v["vmPiscante"]??0,yellow:v["yellow"]??0,allRed:0} as Grupo))];
  const selectedPos=positions[selected];
  const previewGroup=all.find(g=>String(g.id)===selected);
  const previewColor=previewGroup?movementColor(previewGroup,plan,elapsed,offset):"#64748b";
  function duplicate(){
    const g=all.find(g=>g.id===selected);if(!g||!selectedPos)return;
    const id=nextCopyId(selected,Object.keys(positions));
    const t=String(plan.planId)==="SEM_PLANO"?{start:0,verde:0,piscante:0,amarelo:0,geral:0}:tempos(g,plan.tc??120);
    setPositions(old=>({...old,[id]:{...selectedPos,x:num(selectedPos.x,100)+15,y:num(selectedPos.y,100)+15,isSimulatedDuplicate:true,realName:(g.nome??g.name??selected).replace(/ \(CÓPIA\)$/i,"")+" (CÓPIA)",start:t.start,verde:t.verde,vmPiscante:t.piscante,yellow:t.amarelo}}));setSelected(id);
  }
  function removeCopy(){if(!selectedPos?.isSimulatedDuplicate)return;setPositions(old=>{const n={...old};delete n[selected];return n;});setSelected(String(groups.find(g=>!String(g.id).includes("_C"))?.id??""));}
  function patch(id:string,value:Partial<Position>){setPositions(old=>({...old,[id]:{...old[id],...value}}));}
  useEffect(()=>{
    if(!valid)return;
    let alive=true;
    import("leaflet").then(L=>{
      if(!alive||!host.current)return;
      const m=L.map(host.current,{fadeAnimation:false,zoomAnimation:false}).setView([lat,lng],18);
      map.current=m;layer.current=L.layerGroup().addTo(m);
      tiles.current=attachBaseMap(L,m,setTileStatus);
      setLib(L);
    }).catch(()=>{if(alive)setError("NÃO FOI POSSÍVEL CARREGAR O MAPA.");});
    return ()=>{alive=false;tiles.current?.dispose();tiles.current=null;map.current?.remove();map.current=null;layer.current=null;markerRefs.current={};draggingIds.current.clear();};
  },[valid]);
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
  // Rebuild only when geometry or edit mode changes, not on each clock tick.
  const groupSignature=canonical(all);
  useEffect(()=>{
    if(!lib||!map.current||!layer.current)return;
    const L=lib,m=map.current,group=layer.current;group.clearLayers();markerRefs.current={};draggingIds.current.clear();
    const anchor=m.project([lat,lng],18);
    const toLatLng=(x:number,y:number)=>m.unproject(anchor.add(L.point(x-120,y-120)),18);
    const draw=()=>{
      for(const g of all){
        const id=String(g.id??"");if(!id)continue;
        const pos=positions[id]??{};const scale=clamp(num(pos.scale,1),.2,5);
        const size=40*scale;
        const factor=zoomFactor(m.getZoom(),globalScale);
        const px=num(pos.x,100)+size/2,py=num(pos.y,100)+size/2;
        const existing=markerRefs.current[id];
        const icon=L.divIcon({className:"movement-marker",html:markerHtml((pos.tipo as Movement)??infer(g),movementColor(g,live.current.plan,live.current.elapsed,live.current.offset),id,num(pos.r,0),editing&&selected===id),iconSize:[size*factor,size*factor],iconAnchor:[size*factor/2,size*factor/2]});
        if(existing){existing.setIcon(icon);continue;}
        const marker=L.marker(toLatLng(px,py),{icon,draggable:editing&&!aim,keyboard:true,title:id+" — "+(g.name??g.nome??"")}).addTo(group);
        marker.on("click",()=>{setSelected(id);setEditing(true);});
        marker.on("dragstart",()=>{draggingIds.current.add(id);});
        marker.on("dragend",()=>{draggingIds.current.delete(id);const p=m.project(marker.getLatLng(),18).subtract(anchor);patch(id,{x:Math.round((p.x+120-size/2)*100)/100,y:Math.round((p.y+120-size/2)*100)/100});});
        markerRefs.current[id]=marker;
      }
      const pos=positions["label_pos"]??{};
      const factor=zoomFactor(m.getZoom(),globalScale)*clamp(num(pos.scale,1),.2,5);
      const label=L.divIcon({className:"movement-label",html:labelHtml(signal.id,num(pos.r,0),editing&&selected==="label_pos"),iconSize:[40*factor,22*factor],iconAnchor:[0,0]});
      const existingLabel=markerRefs.current["label_pos"];
      if(existingLabel)existingLabel.setIcon(label);
      else{const mk=L.marker(toLatLng(num(pos.x,100),num(pos.y,110)),{icon:label,draggable:editing&&!aim}).addTo(group);mk.on("click",()=>{setSelected("label_pos");setEditing(true);});mk.on("dragend",()=>{const p=m.project(mk.getLatLng(),18).subtract(anchor);patch("label_pos",{x:p.x+120,y:p.y+120});});markerRefs.current["label_pos"]=mk;}
    };
    draw();m.on("zoomend",draw);
    return ()=>{m.off("zoomend",draw);draggingIds.current.clear();};
  // groupSignature keeps the geometry effect stable while the clock runs.
  },[lib,positions,editing,aim,selected,globalScale,lat,lng,groupSignature,signal.id]);
  useEffect(()=>{
    if(!map.current)return;
    for(const g of all){
      const id=String(g.id??""),marker=markerRefs.current[id],pos=positions[id];if(!marker||!pos)continue;
      const color=movementColor(g,plan,elapsed,offset);
      const el=marker.getElement();if(el&&!draggingIds.current.has(id))el.innerHTML=markerHtml((pos.tipo as Movement)??infer(g),color,id,num(pos.r,0),editing&&selected===id);
    }
  },[lib,positions,plan,elapsed,offset,editing,selected,globalScale,groupSignature]);
  async function save(){
    if(busy||aim)return;
    if(all.some(g=>!String(g.nome??g.name??g.phase??"").trim())){toast.error("PREENCHA O NOME DOS GRUPOS.");return;}
    if(!["PISCANTE","APAGADO","SEM_PLANO"].includes(String(plan.planId).toUpperCase())&&all.some(g=>positions[String(g.id)]?.isSimulatedDuplicate&&!validTimes(g,plan.tc??0))){toast.error("TEMPOS DA CÓPIA INVÁLIDOS.");return;}
    setBusy(true);
    try{
      await onSaved?.(structuredClone(positions),{...center});
      setAppliedPositions(structuredClone(positions));setBaseCenter(center);setEditing(false);toast.success(directSave?"POSIÇÕES SALVAS E SINCRONIZADAS.":"AJUSTES APLICADOS. USE SALVAR CONFIGURAÇÕES DA REDE PARA GRAVAR.");
    }catch(e){toast.error(e instanceof Error?e.message:"NÃO FOI POSSÍVEL APLICAR.");}finally{setBusy(false);}
  }
  function cancel(){setAim(false);setCenter(baseCenter);map.current?.setView([Number(baseCenter.latitude.replace(",",".")),Number(baseCenter.longitude.replace(",","."))],18);setPositions(structuredClone(appliedPositions));setEditing(false);}
  if(!valid)return <p className="rounded border p-4 text-sm">SEMÁFORO SEM COORDENADAS VÁLIDAS. CORRIJA A LOCALIZAÇÃO NO ACERVO.</p>;
  return <div data-map-expanded={full?"true":undefined} className={full?"fixed inset-0 z-[60] bg-background p-4 overflow-auto space-y-3":"space-y-3"}>
    <div className="flex flex-wrap gap-2 items-center"><Button size="sm" variant={editing?"default":"outline"} onClick={()=>setEditing(true)}>Editar posições</Button><Button size="sm" variant="outline" onClick={toggleFull}>{full?"Sair da tela cheia":"Tela cheia"}</Button><Button size="sm" variant="outline" onClick={()=>map.current?.setView([lat,lng],18)}>Centralizar</Button><label className="text-xs flex items-center gap-2">ESCALA DO MAPA<input type="range" min=".2" max="3" step=".1" value={globalScale} onChange={e=>setGlobalScale(Number(e.target.value))}/></label></div>
    {error&&<p role="alert" className="text-red-700">{error}</p>}<div className="flex items-center gap-2 text-xs"><span role="status">{tileStatus==="loading"?"CARREGANDO RUAS DO MAPA...":tileStatus==="error"?"FALHA NO CARREGAMENTO DAS RUAS. VERIFIQUE A CONEXÃO.":"MAPA CARREGADO"}</span><Button size="sm" variant="outline" onClick={()=>{map.current?.invalidateSize({pan:true});tiles.current?.reload();}}>Recarregar mapa</Button></div>
    <div className={editing&&!aim?"grid gap-3 items-start lg:grid-cols-[minmax(0,1fr)_minmax(300px,350px)]":"grid gap-3"}><div className="min-w-0 space-y-3">
    <div className="relative"><div ref={host} className={"relative isolate overflow-hidden z-0 rounded-lg border bg-slate-100 w-full "+(full?"h-[calc(100dvh-160px)] min-h-[420px]":"h-[min(65dvh,760px)] min-h-[360px]")} aria-label="Mapa dos movimentos semafóricos"/>{aim&&<div aria-hidden="true" className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center"><div className="relative size-10"><span className="absolute top-1/2 left-0 right-0 h-0.5 bg-red-600 shadow"/><span className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-red-600 shadow"/><span className="absolute inset-2 border-2 border-red-600 rounded-full"/></div></div>}</div>
    <div className="flex flex-wrap items-center gap-2 text-xs"><span>LAT: {center.latitude} · LNG: {center.longitude}</span>{!aim?<Button size="sm" variant="outline" disabled={busy||!lib} onClick={()=>{setEditing(true);setAim(true);}}>Ajustar coordenada central</Button>:<><span className="font-semibold text-red-700">MOVA O MAPA ATÉ A MIRA FICAR NO CENTRO DO CRUZAMENTO.</span><Button size="sm" onClick={()=>{const c=map.current?.getCenter();if(!c)return;setCenter({latitude:c.lat.toFixed(7),longitude:c.lng.toFixed(7)});setAim(false);}}>Aplicar coordenada</Button><Button size="sm" variant="outline" onClick={()=>{setAim(false);map.current?.setView([lat,lng],18);}}>Cancelar ajuste</Button></>}</div>
    </div>
    {editing&&!aim&&<aside className="min-w-0 rounded-lg border bg-card p-3 space-y-3 lg:max-h-[calc(100dvh-230px)] lg:overflow-y-auto"><p className="text-sm">ARRASTE CADA GRUPO SOBRE A VIA. SELECIONE O SENTIDO, A ROTAÇÃO E O TAMANHO. O NÚMERO DO SEMÁFORO TAMBÉM PODE SER ARRASTADO.</p><div className="flex flex-wrap gap-2"><Button size="sm" variant={selected==="label_pos"?"default":"outline"} onClick={()=>setSelected("label_pos")}>NÚMERO DO SEMÁFORO</Button>{all.map(g=><Button key={g.id} size="sm" variant={selected===g.id?"default":"outline"} onClick={()=>setSelected(String(g.id))}>{g.id} — {g.nome??g.name??g.phase}</Button>)}</div>
    {selectedPos&&<div className="grid gap-3"><div className="rounded-lg border bg-muted/30 p-3 space-y-2"><div className="flex items-center justify-between gap-2"><strong className="text-xs">PRÉVIA DO SÍMBOLO</strong><span className="text-xs tabular-nums">{num(selectedPos.r,0)}° · {num(selectedPos.scale,1).toFixed(1)}x</span></div><div className="relative h-40 overflow-hidden rounded border bg-background flex items-center justify-center" aria-label="Prévia em tempo real do símbolo selecionado"><div aria-hidden="true" className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-300"/><div aria-hidden="true" className="absolute inset-y-0 left-1/2 border-l border-dashed border-slate-300"/><div className="relative shrink-0" style={{width:40*clamp(num(selectedPos.scale,1),.2,5),height:(selected==="label_pos"?22:40)*clamp(num(selectedPos.scale,1),.2,5)}} dangerouslySetInnerHTML={{__html:selected==="label_pos"?labelHtml(signal.id,num(selectedPos.r,0),false):markerHtml((selectedPos.tipo as Movement)??"frente",previewColor,selected,num(selectedPos.r,0),false)}}/></div></div><label className="text-xs">ROTAÇÃO: {num(selectedPos.r,0)}°<input className="w-full" type="range" min="0" max="360" step="1" disabled={busy} value={clamp(num(selectedPos.r,0),0,360)} onChange={e=>patch(selected,{r:Number(e.target.value)})}/></label><label className="text-xs">TAMANHO: {num(selectedPos.scale,1).toFixed(1)}x<input className="w-full" type="range" min=".2" max="5" step=".1" disabled={busy} value={num(selectedPos.scale,1)} onChange={e=>patch(selected,{scale:Number(e.target.value)})}/></label>{selected==="label_pos"?<p className="text-sm">ARRASTE O NÚMERO NO MAPA E AJUSTE SUA ROTAÇÃO E TAMANHO ABAIXO.</p>:<><label className="text-xs">NOME DA VIA / GRUPO<input className="w-full border rounded p-2" disabled={busy} value={selectedPos.realName??all.find(g=>g.id===selected)?.nome??""} onChange={e=>patch(selected,{realName:e.target.value.toUpperCase()})}/></label><div className="flex gap-2"><Button size="sm" disabled={busy} onClick={duplicate}>Duplicar grupo</Button>{selectedPos.isSimulatedDuplicate&&<Button size="sm" variant="destructive" disabled={busy} onClick={removeCopy}>Remover cópia</Button>}</div>{selectedPos.isSimulatedDuplicate&&!(["PISCANTE","APAGADO","SEM_PLANO"].includes(String(plan.planId).toUpperCase()))&&<div className="grid grid-cols-2 gap-2">{([["start","INÍCIO"],["verde","VERDE"],["vmPiscante","VM PISCANTE"],["yellow","AMARELO"]] as const).map(([k,label])=><label key={k} className="text-xs">{label}<input type="number" min="0" max={plan.tc??120} step="1" className="w-full border rounded p-2" value={num(selectedPos[k],0)} onChange={e=>patch(selected,{[k]:Number(e.target.value)})}/></label>)}</div>}<div className="text-xs">FORMATO DO ÍCONE<div className="flex flex-wrap gap-2 mt-2">{types.map(t=><button key={t} type="button" aria-pressed={selectedPos.tipo===t} disabled={busy} onClick={()=>patch(selected,{tipo:t})} className={"rounded border p-2 flex flex-col items-center gap-1 "+(selectedPos.tipo===t?"bg-blue-100 border-blue-600":"bg-card")}><svg width="32" height="32" viewBox="0 0 40 40" dangerouslySetInnerHTML={{__html:shape(t,"#2563eb")}}/><span>{t.toUpperCase()}</span></button>)}</div></div></>}</div>}
    <div className="flex flex-wrap gap-2 sticky bottom-0 bg-card py-2 border-t"><Button disabled={busy} onClick={save}>{busy?"Salvando...":directSave?"Salvar posições":"Aplicar ajustes"}</Button><Button variant="outline" disabled={busy} onClick={cancel}>Cancelar</Button></div></aside>}
    </div>
  </div>;
}
