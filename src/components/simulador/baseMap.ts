import type {Map as LMap,TileLayer} from "leaflet";
export type TileStatus="loading"|"ready"|"error";
export function attachBaseMap(L:typeof import("leaflet"),map:LMap,onStatus:(status:TileStatus)=>void){
 let layer:TileLayer|null=null,timeout:number|undefined,disposed=false,failed=false;
 const clear=()=>{if(timeout!==undefined)window.clearTimeout(timeout);};
 const watch=()=>{clear();onStatus("loading");timeout=window.setTimeout(()=>{if(!disposed)onStatus("error");},12000);};
 function reload(){
  if(disposed)return;
  clear();if(layer){layer.off();map.removeLayer(layer);}
  failed=false;
  layer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,updateWhenIdle:true,referrerPolicy:"strict-origin-when-cross-origin",attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
  layer.on("loading",()=>{failed=false;watch();});
  layer.on("tileerror",()=>{failed=true;onStatus("error");});
  layer.on("load",()=>{clear();onStatus(failed?"error":"ready");});
  watch();layer.addTo(map);
 }
 reload();
 return {reload,dispose(){disposed=true;clear();if(layer){layer.off();map.removeLayer(layer);layer=null;}}};
}
