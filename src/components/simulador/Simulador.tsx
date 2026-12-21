import {useEffect,useRef,useState} from "react";
import {collection,doc,getDoc,onSnapshot,runTransaction} from "firebase/firestore";
import {firebaseClient} from "@/integrations/firebase/client";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import {estadoGrupo,type Estado} from "./engine";
import {tempos} from "../programacao/model";
import {validTimes} from "./editGroups";
import {canonical} from "../programacao/validation";
import {MapaMovimentos,type VisualConfig} from "./MapaMovimentos";
import {MapaRede} from "./MapaRede";
import {NetworkDiagram} from "./NetworkDiagram";
import {Programacao,type OfficialAction} from "../programacao/Programacao";
import {keyPlan,isSpecial,validCycle,normalizeOffset,resolveNetworkPlan,orderRank,sortNetwork,orderChanged,restoreNetworkOrder,type Signal,type NetworkSignal} from "./network";
import type {Plano,Grupo} from "../programacao/model";
function groupColor(phase:Estado,t:number){
 const on=Math.floor(t)%2===0;
 const color=phase==="verde"?"#008b44":phase==="vermelho"||(phase==="vermelho-piscante"&&on)?"#dc2626":phase==="amarelo"||(phase==="amarelo-piscante"&&on)?"#ffc000":"#64748b";
 return {backgroundColor:color,color:color==="#ffc000"?"#172333":"#ffffff"};
}
const field="w-full rounded-md border bg-background px-3 py-2";
const planIds=[...Array.from({length:15},(_,i)=>String(i+1).padStart(2,"0")),"PISCANTE","APAGADO"];
export function Simulador({canManage=false}:{canManage?:boolean}={}){
 const [signals,setSignals]=useState<Signal[]>([]),[area,setArea]=useState(""),[search,setSearch]=useState(""),[selected,setSelected]=useState(""),[planId,setPlanId]=useState("01");
 const [items,setItems]=useState<NetworkSignal[]>([]),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [running,setRunning]=useState(false),[speed,setSpeed]=useState(1),[elapsed,setElapsed]=useState(0),[tab,setTab]=useState<"mapa"|"grupos">("mapa"),[editor,setEditor]=useState("");
 const [official,setOfficial]=useState<{key:string;planId:string;action:OfficialAction}|null>(null);
 const clock=useRef(0);
 type VisualDraft={visual:VisualConfig;latitude:string;longitude:string;base:Signal};
 const [drafts,setDrafts]=useState<Record<string,VisualDraft>>({});
 const [savingVisual,setSavingVisual]=useState(false);
 const [baselineOrder,setBaselineOrder]=useState<string[]>([]);
 const dirtyCount=Object.keys(drafts).length;
 const dirtyOrder=orderChanged(items,baselineOrder);
 const dirty=dirtyCount>0||dirtyOrder;
 useEffect(()=>{if(!dirty)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",warn);return()=>window.removeEventListener("beforeunload",warn);},[dirty]);
 async function saveVisual(){
 if(!canManage){setError("SOMENTE ADMINISTRADORES PODEM GRAVAR CONFIGURAÇÕES OFICIAIS.");return;}
 if(savingVisual||!dirty)return;
 if(new Set([...Object.keys(drafts),...(dirtyOrder?items.map(i=>i.signal.key):[])]).size>400){setError("LIMITE DE 400 CRUZAMENTOS POR GRAVAÇÃO. DESCARTE OU DIVIDA OS AJUSTES.");return;}
 setSavingVisual(true);setError("");
 try{
 const db=firebaseClient().db,entries=Object.entries(drafts);
 const order=dirtyOrder?items.map((i,index)=>({key:i.signal.key,base:i.signal.ordemSimulador,index})):[];
 const keys=[...new Set([...entries.map(([key])=>key),...order.map(o=>o.key)])];
 await runTransaction(db,async tx=>{
 const docs=await Promise.all(keys.map(key=>tx.get(doc(db,"semaforos",key))));
 const byKey=new Map(keys.map((key,index)=>[key,docs[index]]));
 for(const o of order){const snap=byKey.get(o.key);if(!snap?.exists()||orderRank(snap.data()["ordemSimulador"])!==o.base)throw Error("ORDEM ALTERADA POR OUTRO USUÁRIO. RECARREGUE A REDE ANTES DE SALVAR.");}
 entries.forEach(([key,d])=>{
 const snap=byKey.get(key);if(!snap?.exists())throw Error("SEMÁFORO NÃO ENCONTRADO: "+d.base.id);
 const v=snap.data();
 const current={ordemSimulador:orderRank(v["ordemSimulador"]),visual:v["posicoesVisuais"]??{},legacy:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith("posicoesVisuais_"))),latitude:String(v["latitude"]??v["lat"]??v["Latitude"]??""),longitude:String(v["longitude"]??v["lng"]??v["Longitude"]??"")};
 const base={visual:d.base.visual,legacy:d.base.legacy,latitude:d.base.latitude,longitude:d.base.longitude};
 if(canonical(current)!==canonical(base))throw Error("CONFIGURAÇÃO ALTERADA POR OUTRO USUÁRIO: "+d.base.id+". DESCARTE OS AJUSTES E REABRA O EDITOR.");
 });
 for(const key of keys){const d=drafts[key],o=order.find(x=>x.key===key);tx.update(doc(db,"semaforos",key),{...(d?{posicoesVisuais:d.visual,latitude:d.latitude,longitude:d.longitude}:{}),...(o?{ordemSimulador:o.index}:{})});}
 });
 setSignals(old=>old.map(i=>drafts[i.key]?{...i,visual:drafts[i.key]!.visual,latitude:drafts[i.key]!.latitude,longitude:drafts[i.key]!.longitude}:i));
 if(order.length){const ranks=new Map(order.map(o=>[o.key,o.index]));setSignals(old=>old.map(x=>ranks.has(x.key)?{...x,ordemSimulador:ranks.get(x.key)}:x));setItems(old=>old.map(i=>ranks.has(i.signal.key)?{...i,signal:{...i.signal,ordemSimulador:ranks.get(i.signal.key)}}:i));setBaselineOrder(order.map(o=>o.key));}
 setDrafts({});setNotice("CONFIGURAÇÕES DA REDE GRAVADAS COM SUCESSO.");
 }catch(e){setError(e instanceof Error?e.message:"NÃO FOI POSSÍVEL SALVAR AS CONFIGURAÇÕES.");}finally{setSavingVisual(false);}
 }
 function discardVisual(){if(!window.confirm("Descartar os ajustes de posição e ordem ainda não gravados?"))return;setDrafts({});setItems(old=>restoreNetworkOrder(old,baselineOrder));setNotice("AJUSTES DA REDE DESCARTADOS.");}

 const draggedDiagram=useRef<string|null>(null);
 const [dropTarget,setDropTarget]=useState<string|null>(null);
 const [timeEdit,setTimeEdit]=useState<{key:string;index:number;group:Grupo}|null>(null);
 useEffect(()=>onSnapshot(collection(firebaseClient().db,"semaforos"),snap=>{setSignals(snap.docs.map(d=>{const v=d.data();return {key:d.id,id:String(v["id"]??d.id),endereco:String(v["endereco"]??""),subarea:String(v["subarea"]??"SEM SUBÁREA"),grupos:Array.isArray(v["grupos"])?v["grupos"]:[],latitude:String(v["latitude"]??v["lat"]??v["Latitude"]??""),longitude:String(v["longitude"]??v["lng"]??v["Longitude"]??""),visual:v["posicoesVisuais"]??{},legacy:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith("posicoesVisuais_"))) as Record<string,VisualConfig>};}).sort((a,b)=>a.id.localeCompare(b.id,"pt-BR",{numeric:true})));setReady(true);},()=>{setReady(false);setError("NÃO FOI POSSÍVEL CONSULTAR O ACERVO.");}),[]);
 useEffect(()=>{if(!running)return;let frame=0,last=performance.now();const tick=(now:number)=>{clock.current+=(now-last)*speed/1000;last=now;setElapsed(Math.floor(clock.current));frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);},[running,speed]);
 function openOfficial(key:string,plan:string,action:OfficialAction){if((!canManage&&action!=="history")||busy||savingVisual||!key)return;if(action!=="history"&&(drafts[key]||dirtyOrder)){setError("SALVE OU DESCARTE OS AJUSTES VISUAIS DESTE SEMÁFORO ANTES DA EDIÇÃO OFICIAL.");return;}if((action!=="history"||canManage)&&items.some(i=>i.signal.key===key)&&!window.confirm("Ao fechar a edição oficial, os tempos e a defasagem temporários deste semáforo serão recarregados. Continuar?"))return;setRunning(false);setError("");setOfficial({key,planId:plan,action});}
 async function closeOfficial(){const target=official;setOfficial(null);if(!target||(!canManage&&target.action==="history"))return;const item=items.find(i=>i.signal.key===target.key);if(!item)return;setBusy(true);try{const db=firebaseClient().db;const [sem,prog]=await Promise.all([getDoc(doc(db,"semaforos",target.key)),getDoc(doc(db,"programacao",target.key))]);if(!sem.exists())throw Error("SEMÁFORO NÃO ENCONTRADO.");const v=sem.data(),d=prog.data();const raw=resolveNetworkPlan(Array.isArray(d?.["planos"])?d["planos"] as Plano[]:[],item.requestedPlanId??item.plan.planId);if(!raw){setItems(old=>old.filter(i=>i.signal.key!==target.key));setNotice("PLANO REMOVIDO OU INVÁLIDO. SEMÁFORO RETIRADO DA SIMULAÇÃO.");return;}const signal={...item.signal,grupos:Array.isArray(v["grupos"])?v["grupos"]:[],visual:v["posicoesVisuais"]??{},legacy:Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith("posicoesVisuais_"))) as Record<string,VisualConfig>,latitude:String(v["latitude"]??v["lat"]??v["Latitude"]??""),longitude:String(v["longitude"]??v["lng"]??v["Longitude"]??"")};const plan={...raw,planId:keyPlan(raw.planId)};const globals:Grupo[]=signal.grupos.length?signal.grupos:d?.["grupos"]??[];const groups=(isSpecial(plan)?globals:plan.groups??[]).map(g=>({...g,nome:globals.find(x=>x.id===g.id)?.nome??g.nome??g.name??g.phase??""}));setSignals(old=>old.map(x=>x.key===target.key?{...x,...signal}:x));setItems(old=>old.map(i=>i.signal.key===target.key?{...i,signal,plan,groups,offset:!isSpecial(plan)&&validCycle(plan)?normalizeOffset(plan.offset??0,plan.tc??0):0}:i));setNotice("PROGRAMAÇÃO OFICIAL RECARREGADA.");}catch(e){setItems(old=>old.filter(i=>i.signal.key!==target.key));setError("NÃO FOI POSSÍVEL ATUALIZAR O SEMÁFORO. CARREGUE-O NOVAMENTE.");}finally{setBusy(false);}}
 function stop(){setRunning(false);clock.current=0;setElapsed(0);}
 async function load(mode:"replace"|"add"|"all"){
 if(busy||savingVisual)return;
 if(dirtyOrder||(mode!=="add"&&dirtyCount)){setError("SALVE OU DESCARTE OS AJUSTES DA REDE ANTES DE CARREGAR OUTRA REDE.");return;}
 const chosen=mode==="all"?signals:mode==="add"?signals.filter(s=>s.key===selected):selected?signals.filter(s=>s.key===selected):area?signals.filter(s=>s.subarea===area):[];
 const targets=mode==="add"?chosen.filter(s=>!items.some(i=>i.signal.key===s.key)):chosen;
 if(!targets.length){setError("SELECIONE UM SEMÁFORO OU SUBÁREA. VERIFIQUE SE JÁ ESTÁ NA REDE.");return;}
 setBusy(true);setError("");setNotice("");stop();
 try{
 const next:NetworkSignal[]=[],skipped:string[]=[];
 // Limit concurrent reads when loading the entire city.
 for(let start=0;start<targets.length;start+=20){
 const batch=await Promise.all(targets.slice(start,start+20).map(async signal=>{
 try{const snap=await getDoc(doc(firebaseClient().db,"programacao",signal.key));const v=snap.data();const plans:Plano[]=Array.isArray(v?.["planos"])?v["planos"]:[];
 const raw=resolveNetworkPlan(plans,planId);if(!raw)return {signal};
 const plan={...raw,planId:keyPlan(raw.planId)};
 const globals:Grupo[]=signal.grupos.length?signal.grupos:Array.isArray(v?.["grupos"])?v["grupos"]:[];
 const groups=(isSpecial(plan)?globals:plan.groups??[]).map(g=>({...g,nome:globals.find(x=>x.id===g.id)?.nome??g.nome??g.name??g.phase??""}));
 const visual=Object.keys(signal.visual).length?signal.visual:signal.legacy["posicoesVisuais_"+plan.planId]??{};
 for(const [id,v] of Object.entries(visual))if(v["isSimulatedDuplicate"]&&!groups.some(g=>g.id===id))groups.push({id,nome:v["realName"]??id,start:v["start"]??0,verde:v["verde"]??0,vmPiscante:v["vmPiscante"]??0,yellow:v["yellow"]??3});
 if(!groups.length)return {signal};
 return {signal,entry:{signal,plan,groups,requestedPlanId:planId,offset:!isSpecial(plan)&&validCycle(plan)?normalizeOffset(plan.offset??0,plan.tc??0):0} as NetworkSignal};
 }catch{return {signal};}
 }));
 for(const b of batch){if("entry" in b&&b.entry)next.push(b.entry);else skipped.push(b.signal.id);}
 }
 if(!next.length){setError("NENHUM SEMÁFORO COM O PLANO SELECIONADO E DADOS VÁLIDOS. A REDE ANTERIOR FOI PRESERVADA.");return;}
 const loaded=sortNetwork(mode==="add"?[...items,...next]:next);
 setItems(loaded);setBaselineOrder(loaded.map(i=>i.signal.key));
 const fallback=next.filter(i=>i.plan.planId==="PISCANTE"&&i.requestedPlanId!=="PISCANTE");
 setNotice([fallback.length?fallback.length+" SEMÁFORO(S) EM MODO PISCANTE POR AUSÊNCIA DO PLANO "+planId+": "+fallback.map(i=>i.signal.id).join(", "):"",skipped.length?skipped.length+" SEMÁFORO(S) NÃO CARREGADOS (PLANO AUSENTE, INVÁLIDO OU FALHA DE LEITURA): "+skipped.join(", "):""].filter(Boolean).join(" | "));
 }finally{setBusy(false);}
 }
 const effective=items.map(i=>{
 const original=signals.find(s=>s.key===i.signal.key)??i.signal;
 const d=drafts[i.signal.key];
 const signal=d?{...original,visual:d.visual,latitude:d.latitude,longitude:d.longitude}:original;
 const visual=Object.keys(signal.visual).length?signal.visual:signal.legacy["posicoesVisuais_"+i.plan.planId]??{};
 const groups=i.groups.filter(g=>!String(g.id).includes("_C")).map(g=>({...g,nome:visual[String(g.id)]?.realName??g.nome??g.name??g.phase??""}));
 for(const [id,v] of Object.entries(visual))if(v["isSimulatedDuplicate"]) {
 const existing=i.groups.find(g=>g.id===id);
 groups.push({...existing,id,nome:v.realName??id,start:d?v.start??0:existing?.start??v.start??0,verde:d?v.verde??0:existing?.verde??v.verde??0,vmPiscante:d?v.vmPiscante??0:existing?.vmPiscante??v.vmPiscante??0,yellow:d?v.yellow??0:existing?.yellow??v.yellow??0,allRed:existing?.allRed??0});
 }
 return {...i,signal,groups};
 });
 const cycles=[...new Set(items.filter(i=>!isSpecial(i.plan)&&validCycle(i.plan)).map(i=>i.plan.tc??0))];
 const timelineCycle=cycles.length?Math.max(...cycles):0;
 const timelineStart=timelineCycle?Math.floor(elapsed/timelineCycle)*timelineCycle:0;
 const timelinePosition=timelineCycle?elapsed-timelineStart:0;
 const filtered=signals.filter(s=>(!area||s.subarea===area||s.key===selected)&&[s.id,s.endereco,s.subarea].join(" ").toUpperCase().includes(search.trim()));
 const editing=effective.find(i=>i.signal.key===editor);
 function offset(key:string,n:number){setItems(old=>old.map(i=>i.signal.key===key?{...i,offset:n}:i));}
 function editTime(item:NetworkSignal,index:number){setRunning(false);const g=item.groups[index];if(!g)return;const t=tempos(g,item.plan.tc??120);setTimeEdit({key:item.signal.key,index,group:{...g,start:t.start,verde:t.verde,vmPiscante:t.piscante,yellow:t.amarelo,allRed:t.geral}});}
 function applyTime(){if(!timeEdit)return;const item=items.find(i=>i.signal.key===timeEdit.key);if(!item||!validTimes(timeEdit.group,item.plan.tc??0)){setError("TEMPOS INVÁLIDOS OU SUPERIORES AO CICLO.");return;}setItems(old=>old.map(i=>i.signal.key===timeEdit.key?{...i,groups:i.groups.map((g,j)=>j===timeEdit.index?timeEdit.group:g)}:i));if(drafts[timeEdit.key]&&drafts[timeEdit.key]?.visual[String(timeEdit.group.id)]?.isSimulatedDuplicate){const g=timeEdit.group;setDrafts(old=>{const d=old[timeEdit.key];if(!d)return old;return {...old,[timeEdit.key]:{...d,visual:{...d.visual,[String(g.id)]:{...d.visual[String(g.id)],start:g.start,verde:g.verde,vmPiscante:g.vmPiscante,yellow:g.yellow}}}};});}setTimeEdit(null);setError("");}
 function dropDiagram(target:string){if(savingVisual||busy)return;const source=draggedDiagram.current;draggedDiagram.current=null;setDropTarget(null);if(!source||source===target)return;setItems(old=>{const from=old.findIndex(i=>i.signal.key===source),to=old.findIndex(i=>i.signal.key===target);if(from<0||to<0)return old;const next=[...old];const [entry]=next.splice(from,1);if(!entry)return old;next.splice(to,0,entry);return next;});}
 function reorder(key:string,d:number){if(savingVisual||busy)return;setItems(old=>{const i=old.findIndex(x=>x.signal.key===key),j=i+d;if(i<0||j<0||j>=old.length)return old;const next=[...old];const a=next[i],b=next[j];if(!a||!b)return old;[next[i],next[j]]=[b,a];return next;});}
 const controls=<div className="rounded-lg bg-[#2f3b4c] text-white p-3 flex flex-wrap items-center justify-center gap-2"><span className="text-sm">TC: {cycles.length===1?cycles[0]+"s":cycles.length?"CICLOS DISTINTOS":"SEM CICLO"}</span><strong className="text-lg text-emerald-300 tabular-nums">TEMPO: {cycles.length===1?elapsed%(cycles[0]??1):elapsed}s</strong><span className="text-xs">{items.length} SEMÁFORO(S)</span>{[1,2,5,10].map(n=><Button key={n} size="sm" variant={speed===n?"default":"outline"} className={speed===n?"bg-blue-600 text-white":"text-slate-900"} disabled={busy||savingVisual} onClick={()=>setSpeed(n)}>{n}x</Button>)}<Button size="sm" className="bg-emerald-600 text-white" disabled={busy||savingVisual} onClick={()=>setRunning(v=>!v)}>{running?"Pausar":"Iniciar"}</Button><Button size="sm" variant="destructive" onClick={stop}>Parar</Button></div>;
 return <section className="space-y-4">
 <div className="rounded-xl border bg-card p-4 space-y-3"><h3 className="font-semibold">CARREGAR REDE SEMAFÓRICA</h3><p className="text-xs text-muted-foreground">Simulação local. Offsets de teste não alteram a programação oficial.</p>
 <div className="grid gap-3 lg:grid-cols-3"><label className="text-xs">SUBÁREA<select className={field} value={area} disabled={busy} onChange={e=>{setArea(e.target.value);setSelected("");}}><option value="">SELECIONE UMA SUBÁREA</option>{Array.from(new Set(signals.map(s=>s.subarea))).sort().map(a=><option key={a}>{a}</option>)}</select></label><div><label className="text-xs">SEMÁFORO ESPECÍFICO<input className={field} placeholder="NÚMERO OU ENDEREÇO" value={search} onChange={e=>setSearch(e.target.value.toUpperCase())}/></label><select className={field} value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);if(e.target.value)setArea("");}}><option value="">SELECIONE O SEMÁFORO</option>{signals.find(s=>s.key===selected)&&!filtered.some(s=>s.key===selected)&&<option value={selected}>{signals.find(s=>s.key===selected)?.id}</option>}{filtered.map(s=><option key={s.key} value={s.key}>{s.id} — {s.endereco.toUpperCase()}</option>)}</select></div><label className="text-xs">PLANO<select className={field} value={planId} disabled={busy} onChange={e=>setPlanId(e.target.value)}>{planIds.map(id=><option key={id} value={id}>{["PISCANTE","APAGADO"].includes(id)?"MODO ":"PLANO "}{id}</option>)}</select></label></div>
 <div className="flex flex-wrap gap-2">{selected&&<Button variant="outline" disabled={busy||savingVisual} onClick={()=>openOfficial(selected,planId,"history")}>Histórico</Button>}{canManage&&selected&&(["positions","groups","program"] as const).map((action,i)=><Button key={action} variant="outline" disabled={busy||savingVisual} onClick={()=>openOfficial(selected,planId,action)}>{["Posicionar fases","Identificar fases","Editar programação"][i]}</Button>)}<Button disabled={!ready||busy||savingVisual||(!area&&!selected)} onClick={()=>load("replace")}>Carregar</Button><Button disabled={!ready||busy||!selected} className="bg-green-700 text-white" onClick={()=>load("add")}>+ Adicionar</Button><Button variant="outline" disabled={!ready||busy||!signals.length} onClick={()=>load("all")}>Carregar toda a rede</Button></div>
 {busy&&<p>CARREGANDO PROGRAMAÇÕES...</p>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}{notice&&<p className="text-xs text-amber-800 break-words">{notice}</p>}</div>
 {items.length>0&&<><div className="rounded-lg border bg-card p-3 flex flex-wrap items-center gap-2"><span className="text-sm font-medium">{dirtyCount?`${dirtyCount} SEMÁFORO(S) COM AJUSTES ${canManage?"NÃO GRAVADOS":"TEMPORÁRIOS"}`:dirtyOrder?"ORDEM DOS DIAGRAMAS ALTERADA":"CONFIGURAÇÕES VISUAIS SEM ALTERAÇÕES PENDENTES"}{dirtyOrder&&dirtyCount>0?" · ORDEM ALTERADA":""}</span>{canManage&&<Button disabled={!dirty||savingVisual||!!editor||busy} onClick={saveVisual}>{savingVisual?"Salvando...":"Salvar configurações da rede"}</Button>}<Button variant="outline" disabled={!dirty||savingVisual||!!editor||busy} onClick={discardVisual}>Descartar ajustes</Button></div>{controls}
 {timelineCycle>0&&<div className="rounded-xl border bg-card px-4 py-3 space-y-2"><div className="flex items-center justify-between gap-2 text-xs font-semibold"><label htmlFor="simulation-timeline">LINHA DO TEMPO {cycles.length>1?"— MAIOR CICLO DE REFERÊNCIA":"DO CICLO"}</label><span className="tabular-nums text-blue-700">{timelinePosition}s / {timelineCycle}s</span></div><input id="simulation-timeline" type="range" className="w-full cursor-ew-resize accent-blue-600" min={0} max={timelineCycle-1} step={1} value={timelinePosition} onPointerDown={()=>setRunning(false)} onChange={e=>{setRunning(false);const next=timelineStart+Number(e.target.value);clock.current=next;setElapsed(next);}}/><div className="relative h-5 text-[10px] text-muted-foreground">{Array.from(new Set([...Array.from({length:Math.ceil(timelineCycle/Math.max(10,Math.ceil(timelineCycle/10/10)*10))},(_,i)=>i*Math.max(10,Math.ceil(timelineCycle/10/10)*10)),timelineCycle])).map(n=><span key={n} className={"absolute top-0 border-l border-slate-400 pt-1 "+(n===0?"":n===timelineCycle?"-translate-x-full":"-translate-x-1/2")} style={{left:n/timelineCycle*100+"%"}}>{n}s</span>)}</div></div>}
 {cycles.length>1&&<p role="alert" className="rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">CICLOS DIFERENTES: {cycles.join(", ")}s. Todos usam o mesmo relógio, mas cada semáforo respeita seu próprio ciclo. Não há um TC global único.</p>}
 <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start"><div className="space-y-3 min-w-0">{effective.map(item=><NetworkDiagram key={item.signal.key} dropActive={dropTarget===item.signal.key} onDragStart={()=>{draggedDiagram.current=item.signal.key;}} onDragOver={()=>{if(draggedDiagram.current&&draggedDiagram.current!==item.signal.key)setDropTarget(item.signal.key);}} onDrop={()=>dropDiagram(item.signal.key)} onDragEnd={()=>{draggedDiagram.current=null;setDropTarget(null);}} item={item} onHistory={()=>openOfficial(item.signal.key,item.plan.planId,"history")} onOfficial={canManage?(action)=>openOfficial(item.signal.key,item.plan.planId,action):undefined} time={elapsed} onOffset={n=>offset(item.signal.key,n)} onRemove={()=>{if(savingVisual||busy)return;if(dirtyOrder||drafts[item.signal.key]){setError("SALVE OU DESCARTE OS AJUSTES DESTE SEMÁFORO ANTES DE REMOVÊ-LO.");return;}setItems(old=>old.filter(i=>i.signal.key!==item.signal.key));setBaselineOrder(old=>old.filter(k=>k!==item.signal.key));stop();}} onMove={d=>reorder(item.signal.key,d)} onEdit={()=>{if(savingVisual)return;setRunning(false);setEditor(item.signal.key);}} onEditGroup={index=>editTime(item,index)}/>)}</div><div className="rounded-xl border bg-card p-3 min-w-0 space-y-3"><div className="flex items-center justify-between gap-2"><strong className="text-sm">PAINEL DA REDE</strong><div className="flex gap-1"><Button size="sm" variant={tab==="grupos"?"default":"outline"} onClick={()=>setTab("grupos")}>Grupos</Button><Button size="sm" variant={tab==="mapa"?"default":"outline"} onClick={()=>setTab("mapa")}>Mapa</Button></div></div>{tab==="mapa"?<MapaRede controls={controls} items={effective} time={elapsed} onEdit={key=>{if(savingVisual)return;setRunning(false);setEditor(key);}}/>:<div className="space-y-3">{controls}{effective.map(item=><div key={item.signal.key}><h4 className="font-semibold text-sm">{item.signal.id} — {item.signal.endereco}</h4>{item.groups.map((g,i)=>{const phase=estadoGrupo(g,item.plan,elapsed,item.offset);return <div className="text-xs rounded-md px-3 py-3 my-1 font-semibold" style={groupColor(phase,elapsed)} aria-label={`${g.id} — ${g.nome??g.name??g.phase??""}: ${phase}`} key={g.id??i}>{g.id} — {g.nome??g.name??g.phase}</div>;})}</div>)}</div>}</div></div></>}
 {editing&&<Dialog open onOpenChange={v=>{if(!v&&window.confirm("Fechar editor? Alterações não salvas serão descartadas."))setEditor("");}}><DialogContent className="w-[98vw] max-w-[1800px] max-h-[96dvh] overflow-y-auto p-4"><DialogTitle>EDITOR DE POSIÇÕES — {editing.signal.id}</DialogTitle><DialogDescription>{canManage?"Selecione e arraste os símbolos. Aplique os ajustes e depois salve as configurações da rede.":"Ajustes locais de simulação. Nenhuma alteração será gravada no cadastro oficial."}</DialogDescription><MapaMovimentos key={editing.signal.key+":"+editing.plan.planId} signal={editing.signal} plan={editing.plan} groups={editing.groups} elapsed={elapsed} offset={editing.offset} onSaved={(positions,center)=>{const base=signals.find(i=>i.key===editing.signal.key)??editing.signal;setDrafts(old=>({...old,[editing.signal.key]:{visual:positions,...center,base:old[editing.signal.key]?.base??base}}));}}/><Button variant="outline" onClick={()=>{if(window.confirm("Fechar editor? Alterações não salvas serão descartadas."))setEditor("");}}>Fechar editor</Button></DialogContent></Dialog>}
 {official&&(canManage||official.action==="history")&&<Programacao key={official.key+":"+official.action} canManage={canManage} embedded={{...official,onClose:()=>{void closeOfficial();}}} onEditing={()=>{}}/>}
 {timeEdit&&<Dialog open onOpenChange={v=>{if(!v)setTimeEdit(null);}}><DialogContent><DialogTitle>EDITAR TEMPOS — {timeEdit.group.id}</DialogTitle><DialogDescription>Alterações temporárias, somente na simulação. Não modificam a programação oficial.</DialogDescription><div className="grid grid-cols-2 gap-3">{([["start","INÍCIO"],["verde","VERDE"],["vmPiscante","VM PISCANTE"],["yellow","AMARELO"],["allRed","VERMELHO GERAL"]] as const).map(([k,label])=><label key={k} className="text-sm">{label}<input className={field} type="number" min="0" step="1" value={timeEdit.group[k]??0} onChange={e=>setTimeEdit(old=>old?{...old,group:{...old.group,[k]:e.target.value===""?NaN:Number(e.target.value)}}:null)}/></label>)}</div>{error&&<p role="alert" className="text-red-700 text-sm">{error}</p>}<div className="flex gap-2"><Button onClick={applyTime}>Aplicar tempos</Button><Button variant="outline" onClick={()=>{setTimeEdit(null);setError("");}}>Cancelar</Button></div></DialogContent></Dialog>}
 </section>;
}
