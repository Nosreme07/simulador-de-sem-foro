import { useState, type ReactNode } from "react";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import {Dialog,DialogContent,DialogTitle,DialogDescription} from "@/components/ui/dialog";
import { toast } from "sonner";
import { tempos, ordenarPlanos, type Plano, type Grupo } from "./model";
import type { Dados, Evento } from "./Programacao";
import { AgendaSemanal, cycleLabel, planKey } from "./AgendaSemanal";
import { ImportarAgendamento } from "./ImportarAgendamento";
import { validateProgramming, canonical, eventPlan, planOptions, renameRegularPlan, editScheduledEvent, matchingScheduledEvents, editScheduledPeriod } from "./validation";

const days=[["seg","Segunda"],["ter","Terça"],["qua","Quarta"],["qui","Quinta"],["sex","Sexta"],["sab","Sábado"],["dom","Domingo"]] as const;
const field="w-full rounded-md border bg-background px-3 py-2";
const special=(id:string)=>id==="PISCANTE"||id==="APAGADO";
const label=(p:Plano)=>(p.type==="special"?"MODO ":"PLANO ")+p.planId;
const emptyPlan=(id:string,grupos:Grupo[]):Plano=>({planId:id,type:special(id)?"special":"normal",tc:special(id)?0:100,offset:0,groups:special(id)?[]:grupos.map(g=>({id:g.id??"",name:g.nome??g.name??"",phase:g.nome??g.name??"",stage:1,start:0,verde:0,vmPiscante:0,yellow:0,allRed:0}))});
type Props={semaforo:{key:string;subarea:string;grupos:Grupo[]};initial:Dados|null;grupos:Grupo[];onClose:()=>void;diagram:(p:Plano)=>ReactNode};
export function EditorProgramacao({semaforo,initial,grupos,onClose,diagram}:Props){
  const [base]=useState(()=>canonical(initial));
  const [baseGroups]=useState(()=>canonical(semaforo.grupos));
  const [plans,setPlans]=useState<Plano[]>(()=>ordenarPlanos(structuredClone(initial?.planos??[])));
  const [agenda,setAgenda]=useState<Record<string,Evento[]>>(()=>structuredClone(initial?.agendamento??{}));
  const [notes,setNotes]=useState(initial?.observacoes??"");
  const [id,setId]=useState(String(plans[0]?.planId??""));
  const [newId,setNewId]=useState("");
  const [openPlan,setOpenPlan]=useState<string|null>(null);
  const [pending,setPending]=useState<string[]>([]);
  const [savedDraft,setSavedDraft]=useState<string[]>([]);
  const [day,setDay]=useState("seg");
  const [hour,setHour]=useState("06:00");
  const [eventId,setEventId]=useState("");
  const [importOpen,setImportOpen]=useState(false);
  const [eventEdit,setEventEdit]=useState<{day:string;index:number;hour:string;planId:string;scope:"single"|"period";selectedDays:string[]}|null>(null);
  const [eventError,setEventError]=useState("");
  const [reason,setReason]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const plan=plans.find(p=>String(p.planId)===id);
  const planEditing=openPlan===id;
  const planPending=pending.includes(id);
  function savePlan(){
    if(!plan||!planEditing)return;
    const errors=validateProgramming([plan],{});
    if(errors.length){toast.error(errors[0]);return;}
    setPending(x=>x.filter(v=>v!==id));setSavedDraft(x=>Array.from(new Set([...x,id])));setOpenPlan(null);toast.success("Plano salvo no rascunho. Confirme a programação para gravar no Firebase.");
  }
  function selectPlan(next:string){if(openPlan!==null&&pending.includes(openPlan)){toast.error("Salve o plano atual antes de trocar.");return;}setOpenPlan(null);setId(next);}
  const inputColor=(k:string)=>k==="verde"?"bg-green-100 border-green-300 text-green-800":k==="yellow"?"bg-yellow-100 border-yellow-300 text-yellow-900":k==="vmPiscante"?"bg-red-100 border-red-300 text-red-800":k==="allRed"?"bg-red-100 border-red-300 text-red-800":"bg-slate-100 border-slate-300 text-slate-800";
  const options=planOptions.filter(x=>!plans.some(p=>String(p.planId)===x));
  function patch(p:Partial<Plano>){if(!planEditing)return;setPending(x=>Array.from(new Set([...x,id])));setSavedDraft(x=>x.filter(v=>v!==id));setPlans(list=>list.map(x=>String(x.planId)===id?{...x,...p}:x));}
  function add(copy:boolean){
    if(!options.includes(newId)||pending.length)return;
    const next=copy&&plan&&!special(newId)&&plan.type!=="special"?{...structuredClone(plan),planId:newId}:emptyPlan(newId,grupos);
    setPlans(x=>ordenarPlanos([...x,next]));setId(newId);setOpenPlan(newId);setPending([newId]);setNewId("");
  }
  function rename(){
    if(!plan||pending.length||!newId)return;
    try{
      const next=renameRegularPlan(plans,agenda,id,newId);
      if(!window.confirm("Renomear o plano "+id+" para "+newId+" e atualizar seus agendamentos?"))return;
      setPlans(ordenarPlanos(next.plans));setAgenda(next.agenda);setSavedDraft(x=>x.map(v=>v===id?newId:v));setOpenPlan(null);if(eventId===id)setEventId(newId);setId(newId);setNewId("");toast.success("Plano renomeado no rascunho. Confirme e salve para gravar.");
    }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível renomear.");}
  }
  function remove(){
    if(!plan)return;
    if(Object.values(agenda).flat().some(e=>eventPlan(e.nomePlano)===id)){toast.error("Remova primeiro os agendamentos que utilizam este plano.");return;}
    if(!window.confirm("Excluir este plano do rascunho?"))return;
    setPlans(x=>x.filter(p=>String(p.planId)!==id));setPending(x=>x.filter(v=>v!==id));setSavedDraft(x=>x.filter(v=>v!==id));setOpenPlan(null);setId(String(ordenarPlanos(plans.filter(p=>String(p.planId)!==id))[0]?.planId??""));
  }
  function addEvent(){
    const p=plans.find(x=>String(x.planId)===eventId);
    if(!p||!/^([01]\d|2[0-3]):[0-5]\d$/.test(hour)){toast.error("Selecione um plano e horário válidos.");return;}
    const keys=day==="todos"?days.map(d=>d[0]):day==="uteis"?days.slice(0,5).map(d=>d[0]):day==="fim"?["sab","dom"]:day==="seg_sab"?days.slice(0,6).map(d=>d[0]):[day];
    if(keys.some(k=>(agenda[k]??[]).some(e=>e.hora===hour))){toast.error("Já existe um plano neste horário em pelo menos um dia selecionado.");return;}
    setAgenda(a=>{const n={...a};for(const k of keys)n[k]=[...(a[k]??[]),{hora:hour,nomePlano:label(p)}].sort((x,y)=>x.hora.localeCompare(y.hora));return n;});
  }
  function openEventEdit(day:string,index:number){const event=agenda[day]?.[index];if(!event||busy)return;setEventError("");setEventEdit({day,index,hour:event.hora,planId:String(plans.find(p=>planKey(p.planId)===planKey(event.nomePlano))?.planId??""),scope:"single",selectedDays:matchingScheduledEvents(agenda,day,index).map(m=>m.day)});}
  function saveEventEdit(){if(!eventEdit||busy)return;try{setAgenda(eventEdit.scope==="period"?editScheduledPeriod(agenda,plans,eventEdit.day,eventEdit.index,eventEdit.hour,eventEdit.planId,eventEdit.selectedDays):editScheduledEvent(agenda,plans,eventEdit.day,eventEdit.index,eventEdit.hour,eventEdit.planId));setEventEdit(null);setEventError("");toast.success(eventEdit.scope==="period"?"Período atualizado no rascunho.":"Horário atualizado no rascunho.");}catch(e){setEventError(e instanceof Error?e.message:"Não foi possível editar o horário.");}}
  async function save(){
    if(busy)return;
    if(pending.length){setError("Salve o plano em edição antes de confirmar a programação.");return;}
    const errors=validateProgramming(plans,agenda);
    if(errors.length){setError(errors.join("\n"));return;}
    if(!reason.trim()){setError("Informe o motivo da edição.");return;}
    if(!window.confirm("Salvar esta programação no Firebase compartilhado com o Flutter?"))return;
    setBusy(true);setError("");
    try{
      const {db,auth}=firebaseClient();
      const user=auth.currentUser;if(!user)throw new Error("Sessão encerrada.");
      const ref=doc(db,"programacao",semaforo.key);
      await runTransaction(db,async tx=>{
        const current=await tx.get(ref);
        const sem=await tx.get(doc(db,"semaforos",semaforo.key));
        const profile=await tx.get(doc(db,"usuarios",user.uid));
        const u=profile.data();
        if(!u||String(u["status"]??"ATIVO").toUpperCase()!=="ATIVO"||!["admin","administrador"].includes(String(u["perfil"]).trim().toLowerCase()))throw new Error("Perfil sem autorização.");
        if(!sem.exists()||canonical(sem.data()["grupos"]??[])!==baseGroups)throw new Error("Os grupos do acervo mudaram. Cancele e reabra a edição.");
        if(canonical(current.exists()?current.data():null)!==base)throw new Error("A programação foi alterada por outro usuário. Cancele e reabra para conferir os dados atuais.");
        const payload={semaforo_id:semaforo.key,grupos,planos:ordenarPlanos(plans),agendamento:agenda,observacoes:notes,subarea:String(sem.data()["subarea"]??semaforo.subarea),ultima_atualizacao:serverTimestamp(),motivo_edicao:reason.trim().toUpperCase(),usuario_edicao:String(u["nomeCompleto"]??u["nome"]??user.email??user.uid).toUpperCase(),usuario_edicao_uid:user.uid};
        // Replace the schedule map, including removed entries, without replacing unrelated fields.
        if(current.exists())tx.update(ref,payload);else tx.set(ref,payload);
      });
      toast.success("Programação salva.");onClose();
    }catch(e){setError(e instanceof Error?e.message:"Não foi possível salvar.");}finally{setBusy(false);}
  }
  return <section className="space-y-4">
    <div className="rounded-xl border bg-orange-50 text-orange-950 p-4 text-sm">Rascunho: Salvar plano valida e bloqueia os campos localmente. Somente Confirmar e salvar grava a programação no Firebase. Revise os conflitos de movimentos e os intervalos de segurança com um responsável técnico antes de utilizar os planos em operação.</div>
    <fieldset disabled={busy} className="space-y-4 min-w-0">
    <div className="rounded-xl border bg-card p-4 space-y-4">
      <h3 className="font-semibold">Planos semafóricos</h3>
      <div className="flex flex-wrap gap-2">{ordenarPlanos(plans).map(p=><Button key={p.planId} type="button" variant={String(p.planId)===id?"default":"outline"} className={String(p.planId)===id?"bg-[#2f3b4c] text-white ring-2 ring-orange-400 ring-offset-2":""} onClick={()=>selectPlan(String(p.planId))}>{label(p)}{pending.includes(String(p.planId))?" *":""}</Button>)}</div>
      <div className="flex flex-wrap gap-2"><select className="rounded border bg-background px-3 py-2" aria-label="Novo plano" value={newId} onChange={e=>setNewId(e.target.value)}><option value="">Identificação disponível</option>{options.map(x=><option key={x}>{x}</option>)}</select><Button disabled={!newId||pending.length>0} onClick={()=>add(false)}>Criar plano</Button><Button variant="outline" disabled={!newId||!plan||pending.length>0} onClick={()=>add(true)}>Duplicar plano</Button><Button variant="outline" disabled={!newId||!plan||plan.type==="special"||!/^\d+$/.test(String(plan.planId))||!/^\d+$/.test(newId)||pending.length>0} onClick={rename}>Renomear plano</Button></div>
      {plan&&<><div className="flex flex-wrap items-center justify-between"><div><strong>{label(plan)}</strong>{savedDraft.includes(id)&&<span className="ml-2 text-xs text-green-700">Salvo no rascunho</span>}</div><div className="flex gap-2">{planEditing?<Button className="bg-green-700 text-white hover:bg-green-800" disabled={!planPending} onClick={savePlan}>Salvar plano</Button>:<Button onClick={()=>setOpenPlan(id)}>Editar plano</Button>}{planEditing&&!planPending&&<Button variant="outline" onClick={()=>setOpenPlan(null)}>Cancelar</Button>}<Button variant="destructive" onClick={remove}>Excluir plano</Button></div></div>
        {plan.type!=="special"&&<><div className="grid grid-cols-2 gap-3">{([["tc","Ciclo (s)"],["offset","Defasagem (s)"]] as const).map(([k,t])=><label key={k}>{t}<input className={field} type="number" min={k==="tc"?1:0} max={3600} step={1} disabled={!planEditing} value={Number.isNaN(plan[k])?"":plan[k]??(k==="tc"?120:0)} onChange={e=>patch({[k]:e.target.value===""?NaN:Number(e.target.value)})}/></label>)}</div>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr>{["Grupo","Estágio","Início","Verde","VM piscante","Amarelo","V. geral"].map(h=><th key={h} className="p-2 text-left">{h}</th>)}</tr></thead><tbody>{(plan.groups??[]).map((g,i)=>{const t=tempos(g,plan.tc??120);const fields=[["stage",g.stage??1],["start",t.start],["verde",t.verde],["vmPiscante",t.piscante],["yellow",t.amarelo],["allRed",t.geral]] as const;return <tr key={i}><td className="p-2">{g.id} — {g.name??g.phase}</td>{fields.map(([k,v])=><td key={k} className="p-1"><input aria-label={(g.id??"Grupo")+" "+k} type="number" step={1} min={k==="stage"?1:0} disabled={!planEditing} className={"w-20 border rounded p-2 font-semibold disabled:opacity-80 "+inputColor(k)} value={Number.isFinite(v)?v:""} onChange={e=>patch({groups:(plan.groups??[]).map((x,j)=>j===i?{...x,[k]:e.target.value===""?NaN:Number(e.target.value)}:x)})}/></td>)}</tr>})}</tbody></table></div></>}
        {diagram(plan)}
      </>}
    </div>
    <div className="rounded-xl border bg-card p-4 space-y-3"><h3 className="font-semibold">Agendamento semanal</h3>
      <div className="flex flex-wrap gap-2"><select aria-label="Dia" className="border rounded p-2 bg-background" value={day} onChange={e=>setDay(e.target.value)}>{days.map(([k,n])=><option key={k} value={k}>{n}</option>)}<option value="uteis">Seg a Sex</option><option value="seg_sab">Seg a Sáb</option><option value="fim">Sáb e Dom</option><option value="todos">Todos os dias</option></select><input aria-label="Horário" type="time" className="border rounded p-2" value={hour} onChange={e=>setHour(e.target.value)}/><select aria-label="Plano do agendamento" className="border rounded p-2 bg-background" value={eventId} onChange={e=>setEventId(e.target.value)}><option value="">Selecionar plano</option>{ordenarPlanos(plans).map(p=><option key={p.planId} value={p.planId}>{label(p).toUpperCase()} — {cycleLabel(label(p),plans)}</option>)}</select><Button onClick={addEvent}>Adicionar horário</Button></div>
      <AgendaSemanal agenda={agenda} plans={plans} onEdit={openEventEdit} onRemove={(day,index)=>setAgenda(a=>({...a,[day]:(a[day]??[]).filter((_,j)=>j!==index)}))}/>
      <Button type="button" variant="outline" onClick={()=>setImportOpen(true)}>Importar agendamento</Button>
    </div>
    <div className="rounded-xl border bg-card p-4 space-y-3"><label className="block">Observações<textarea className={field} rows={3} value={notes} onChange={e=>setNotes(e.target.value.toUpperCase())}/></label><label className="block">Motivo da edição (obrigatório)<textarea className={field} rows={2} value={reason} onChange={e=>setReason(e.target.value.toUpperCase())}/></label>{error&&<p role="alert" className="text-red-700 whitespace-pre-wrap text-sm">{error}</p>}<div className="flex gap-2"><Button onClick={save}>{busy?"Salvando...":"Confirmar e salvar"}</Button><Button variant="outline" onClick={()=>{if(window.confirm("Descartar o rascunho?"))onClose();}}>Cancelar edição</Button></div></div>
    </fieldset>
    {eventEdit&&<Dialog open onOpenChange={open=>{if(!open)setEventEdit(null);}}><DialogContent><DialogTitle>EDITAR HORÁRIO — {days.find(d=>d[0]===eventEdit.day)?.[1]?.toUpperCase()}</DialogTitle><DialogDescription>Escolha se deseja alterar somente este dia ou o período com o mesmo plano e horário original.</DialogDescription><form className="space-y-3" onSubmit={e=>{e.preventDefault();saveEventEdit();}}><label className="block text-sm">Horário<input type="time" required className={field} value={eventEdit.hour} onChange={e=>setEventEdit(old=>old?{...old,hour:e.target.value}:null)}/></label><label className="block text-sm">Plano<select required className={field} value={eventEdit.planId} onChange={e=>setEventEdit(old=>old?{...old,planId:e.target.value}:null)}><option value="">Selecione um plano</option>{ordenarPlanos(plans).map(p=><option key={p.planId} value={p.planId}>{label(p)} — {cycleLabel(label(p),plans)}</option>)}</select></label><fieldset className="rounded-md border p-3 space-y-2"><legend className="text-sm font-semibold px-1">Aplicar alteração</legend><label className="flex items-center gap-2 text-sm"><input type="radio" name="event-scope" checked={eventEdit.scope==="single"} onChange={()=>{setEventError("");setEventEdit(old=>old?{...old,scope:"single"}:null);}}/>Somente este dia</label><label className="flex items-center gap-2 text-sm"><input type="radio" name="event-scope" checked={eventEdit.scope==="period"} onChange={()=>{setEventError("");setEventEdit(old=>old?{...old,scope:"period"}:null);}}/>Todo o período correspondente ({matchingScheduledEvents(agenda,eventEdit.day,eventEdit.index).length} horário(s))</label>{eventEdit.scope==="period"&&<div className="space-y-2"><p className="text-xs text-muted-foreground">Mesmo plano e horário original. Desmarque os dias que deseja preservar.</p><div className="grid grid-cols-2 gap-2">{days.map(([key,name])=>{const available=matchingScheduledEvents(agenda,eventEdit.day,eventEdit.index).some(m=>m.day===key);return <label key={key} className="flex gap-2 items-center text-sm"><input type="checkbox" disabled={!available} checked={available&&eventEdit.selectedDays.includes(key)} onChange={ev=>{const checked=ev.target.checked;setEventEdit(old=>old?{...old,selectedDays:checked?[...old.selectedDays,key]:old.selectedDays.filter(d=>d!==key)}:null);}}/>{name}</label>;})}</div><p className="text-xs font-medium">{eventEdit.selectedDays.length} dia(s) serão alterados.</p></div>}</fieldset>{eventError&&<p role="alert" className="text-sm text-red-700">{eventError}</p>}<div className="flex gap-2"><Button type="submit" disabled={eventEdit.scope==="period"&&!eventEdit.selectedDays.length}>{eventEdit.scope==="period"?"Salvar período":"Salvar horário"}</Button><Button type="button" variant="outline" onClick={()=>setEventEdit(null)}>Cancelar</Button></div></form></DialogContent></Dialog>}
    {importOpen&&<ImportarAgendamento destination={semaforo.key} plans={plans} onClose={()=>setImportOpen(false)} onImport={(next,addedModes)=>{setPlans(old=>ordenarPlanos([...old,...addedModes.filter(p=>!old.some(x=>planKey(x.planId)===planKey(p.planId)))]));setAgenda(next);setImportOpen(false);toast.success("Agendamento importado para o rascunho. Confirme e salve a programação para gravar.");}}/>}
  </section>;
}
