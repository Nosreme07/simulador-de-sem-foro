import type {Map as LMap,GridLayer,Coords,DoneCallback} from "leaflet";
export type TileStatus="loading"|"ready"|"error";
export function attachBaseMap(L:typeof import("leaflet"),map:LMap,onStatus:(status:TileStatus)=>void){
 let layer:GridLayer|null=null,timeout:number|undefined,disposed=false;
 const pane=map.getPane("streetRaster")??map.createPane("streetRaster");
 Object.assign(pane.style,{zIndex:"200",opacity:"1",visibility:"visible",pointerEvents:"none"});
 const clear=()=>{if(timeout!==undefined)window.clearTimeout(timeout);};
 // Use canvas tiles rather than DOM images: this isolates the street layer
 // from image-specific CSS and browser image compositing in the preview iframe.
 const Raster=L.GridLayer.extend({
  createTile(coords:Coords,done:DoneCallback){
   const canvas=document.createElement("canvas");
   canvas.width=256;canvas.height=256;
   Object.assign(canvas.style,{width:"256px",height:"256px",maxWidth:"none",maxHeight:"none",display:"block",opacity:"1"});
   const image=new Image();
   image.referrerPolicy="strict-origin-when-cross-origin";
   image.onload=()=>{try{const ctx=canvas.getContext("2d");if(!ctx||!image.naturalWidth)throw new Error("Tile sem imagem");ctx.drawImage(image,0,0,256,256);canvas.dataset.rasterReady="true";done(undefined,canvas);}catch(e){done(e instanceof Error?e:new Error("Falha ao desenhar tile"),canvas);}};
   image.onerror=()=>done(new Error("Falha ao baixar tile"),canvas);
   image.src=`https://tile.openstreetmap.org/${coords.z}/${coords.x}/${coords.y}.png`;
   return canvas;
  }
 });
 function inspect(){
  if(disposed)return;
  const bounds=map.getContainer().getBoundingClientRect();
  const rendered=Array.from(pane.querySelectorAll<HTMLCanvasElement>('canvas[data-raster-ready="true"]')).filter(c=>{
   const r=c.getBoundingClientRect(),s=getComputedStyle(c);
   return r.width>0&&r.height>0&&r.right>bounds.left&&r.left<bounds.right&&r.bottom>bounds.top&&r.top<bounds.bottom&&s.visibility==="visible"&&s.display!=="none"&&Number(s.opacity)>0;
  });
  return rendered.length;
 }
 function reload(){
  if(disposed)return;
  clear();if(layer){layer.off();map.removeLayer(layer);}
  let failures=0;
  const next=new Raster({pane:"streetRaster",tileSize:256,maxZoom:19,updateWhenIdle:true,keepBuffer:2,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}) as GridLayer;
  layer=next;
  const watch=()=>{clear();failures=0;onStatus("loading");timeout=window.setTimeout(()=>{if(!disposed&&layer===next)onStatus("error");},12000);};
  next.on("loading",watch);
  next.on("tileerror",()=>{failures++;});
  next.on("load",()=>{clear();requestAnimationFrame(()=>{if(disposed||layer!==next)return;onStatus(!failures&&inspect()?"ready":"error");});});
  watch();next.addTo(map);
 }
 reload();
 return {reload,dispose(){disposed=true;clear();if(layer){layer.off();map.removeLayer(layer);layer=null;}}};
}
