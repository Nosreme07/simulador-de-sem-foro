import { useEffect, useRef, useState } from "react";
import type { Signal } from "./Acervo";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";

const iconHtml='<svg xmlns="http://www.w3.org/2000/svg" width="32" height="42" viewBox="0 0 32 42"><path d="M16 41L7 28A15 15 0 1 1 25 28Z" fill="#2f3b4c" stroke="white" stroke-width="1.5"/><rect x="9" y="3" width="14" height="24" rx="3" fill="#111827"/><circle cx="16" cy="8" r="3" fill="#ef4444"/><circle cx="16" cy="15" r="3" fill="#facc15"/><circle cx="16" cy="22" r="3" fill="#22c55e"/></svg>';
function points(signals:Signal[]){
  return signals.flatMap(s=>{
    if(!s.latitude.trim()||!s.longitude.trim())return [];
    const lat=Number(s.latitude.replace(",",".")),lng=Number(s.longitude.replace(",","."));
    return Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180&&!(lat===0&&lng===0)?[{s,lat,lng}]:[];
  });
}
export function MapaSemaforos({signals,onSelect}:{signals:Signal[];onSelect:(s:Signal)=>void}){
  const host=useRef<HTMLDivElement>(null);
  const map=useRef<LeafletMap|null>(null);
  const markers=useRef<LayerGroup|null>(null);
  const [library,setLibrary]=useState<typeof import("leaflet")|null>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    let active=true;
    import("leaflet").then(L=>{
      if(!active||!host.current)return;
      const m=L.map(host.current).setView([-8.05428,-34.8813],12);
      map.current=m;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(m);
      markers.current=L.layerGroup().addTo(m);
      setLibrary(L);
    }).catch(()=>{if(active)setError("Não foi possível carregar o mapa.");});
    return ()=>{active=false;map.current?.remove();map.current=null;markers.current=null;};
  },[]);
  useEffect(()=>{
    if(!library||!map.current||!markers.current)return;
    const L=library, m=map.current, group=markers.current;
    group.clearLayers();
    const ps=points(signals);
    const icon=L.divIcon({html:iconHtml,className:"semaforo-map-icon",iconSize:[32,42],iconAnchor:[16,41]});
    for(const {s,lat,lng} of ps){
      const marker=L.marker([lat,lng],{icon,title:"SEMÁFORO "+s.id,alt:"SEMÁFORO "+s.id});
      const content=document.createElement("div");
      const title=document.createElement("strong");title.textContent="SEMÁFORO "+s.id;
      const address=document.createElement("p");address.textContent=s.endereco;
      const area=document.createElement("p");area.textContent=s.subarea;
      const btn=document.createElement("button");btn.type="button";btn.textContent="VER DETALHES";btn.className="text-blue-700 underline";btn.onclick=()=>onSelect(s);
      content.append(title,address,area,btn);marker.bindPopup(content);marker.addTo(group);
    }
    if(ps.length===1&&ps[0])m.setView([ps[0].lat,ps[0].lng],17);
    else if(ps.length>1)m.fitBounds(L.latLngBounds(ps.map(p=>[p.lat,p.lng] as [number,number])),{padding:[30,30],maxZoom:16});
    m.invalidateSize();
  },[library,signals,onSelect]);
  const count=points(signals).length;
  return <div className="space-y-2"><p className="text-sm font-medium">{count} SEMÁFORO(S) NO MAPA{signals.length-count>0?" · "+(signals.length-count)+" SEM COORDENADAS VÁLIDAS":""}</p>{error&&<p role="alert" className="text-red-700">{error}</p>}<div ref={host} className="relative z-0 h-[520px] w-full rounded-lg border bg-slate-100" aria-label="Mapa dos semáforos"/>{count===0&&<p className="text-sm text-muted-foreground">Nenhum semáforo com coordenadas válidas para os filtros selecionados.</p>}</div>;
}
