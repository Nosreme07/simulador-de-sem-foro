import { useEffect, useState } from "react";
import { collection, doc, getDocs, getDoc } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AgendaSemanal, planKey, cycleLabel } from "./AgendaSemanal";
import { prepareImport, specialImportOptions, prepareImportWithModes } from "./importAgenda";
import type { Evento } from "./Programacao";
import type { Plano } from "./model";

type Source={key:string;id:string;endereco:string;subarea:string};
type Preview={raw:unknown;plans:Plano[]};
export function ImportarAgendamento({destination,plans,onClose,onImport}:{destination:string;plans:Plano[];onClose:()=>void;onImport:(agenda:Record<string,Evento[]>,addedModes:Plano[])=>void}){
  const [sources,setSources]=useState<Source[]>([]);
  const [search,setSearch]=useState("");
  const [area,setArea]=useState("");
  const [selected,setSelected]=useState("");
  const [loading,setLoading]=useState(true);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [previewLoading,setPreviewLoading]=useState(false);
  const [listError,setListError]=useState("");
  const [error,setError]=useState("");
  const [mapping,setMapping]=useState<Record<string,string>>({});
  useEffect(()=>{
    let live=true;
    getDocs(collection(firebaseClient().db,"semaforos")).then(snap=>{
      if(!live)return;
      setSources(snap.docs.filter(d=>d.id!==destination).map(d=>{const v=d.data();return {key:d.id,id:String(v["id"]??d.id),endereco:String(v["endereco"]??""),subarea:String(v["subarea"]??"SEM SUBÁREA")};}).sort((a,b)=>a.id.localeCompare(b.id,"pt-BR",{numeric:true})));
    }).catch(()=>{if(live)setListError("NÃO FOI POSSÍVEL CONSULTAR O ACERVO. VERIFIQUE AS PERMISSÕES.");}).finally(()=>{if(live)setLoading(false);});
    return ()=>{live=false;};
  },[destination]);
  useEffect(()=>{
    if(!selected)return;
    let live=true;
    setPreviewLoading(true);setPreview(null);setError("");
    getDoc(doc(firebaseClient().db,"programacao",selected)).then(snap=>{
      if(!live)return;
      if(!snap.exists()){setError("O SEMÁFORO SELECIONADO NÃO POSSUI PROGRAMAÇÃO.");return;}
      const v=snap.data();setPreview({raw:v["agendamento"]??{},plans:Array.isArray(v["planos"])?v["planos"]:[]});
    }).catch(()=>{if(live)setError("NÃO FOI POSSÍVEL CARREGAR O AGENDAMENTO. VERIFIQUE AS PERMISSÕES.");}).finally(()=>{if(live)setPreviewLoading(false);});
    return ()=>{live=false;};
  },[selected]);
  const filtered=sources.filter(s=>(!area||s.subarea===area)&&[s.id,s.endereco,s.subarea].join(" ").toUpperCase().includes(search.trim()));
  const source=sources.find(s=>s.key===selected);
  const choices=specialImportOptions(plans);
  const prepared=preview?prepareImportWithModes(preview.raw,plans,mapping):null;
  const origin=preview?prepareImport(preview.raw,preview.plans):null;
  const used=origin?Array.from(new Set(Object.values(origin.agenda).flat().map(e=>planKey(e.nomePlano)))).sort((a,b)=>a.localeCompare(b,"pt-BR",{numeric:true})):[];
  const destinationKeys=new Set(choices.map(p=>planKey(p.planId)));
  const choice=(k:string)=>Object.hasOwn(mapping,k)?mapping[k]??"":destinationKeys.has(k)?k:"";
  const name=(k:string)=>["PISCANTE","APAGADO"].includes(k)?"MODO "+k:"PLANO "+k;
  const remapped=used.some(k=>choice(k)!==k&&!!choice(k));
  const canImport=!!prepared&&!prepared.errors.length&&!prepared.missing.length&&!previewLoading;
  function choose(key:string){setSelected(key);setMapping({});setPreview(null);setError("");setPreviewLoading(!!key);}
  return <Dialog open onOpenChange={v=>{if(!v)onClose();}}>
    <DialogContent className="w-[96vw] max-w-[1200px] max-h-[90vh] overflow-y-auto">
      <DialogTitle>IMPORTAR AGENDAMENTO SEMANAL</DialogTitle>
      <DialogDescription>Selecione outro semáforo do acervo para copiar seus horários. Os planos e tempos do semáforo atual não serão substituídos.</DialogDescription>
      <div className="space-y-3">
        {listError&&<p role="alert" className="text-sm text-red-700">{listError}</p>}
        <div className="grid gap-2 sm:grid-cols-2"><input className="rounded-md border bg-background p-2" aria-label="Pesquisar semáforo de origem" placeholder="NÚMERO OU ENDEREÇO" value={search} onChange={e=>setSearch(e.target.value.toUpperCase())}/><select className="rounded-md border bg-background p-2" aria-label="Filtrar subárea" value={area} onChange={e=>setArea(e.target.value)}><option value="">TODAS AS SUBÁREAS</option>{Array.from(new Set(sources.map(s=>s.subarea))).sort().map(s=><option key={s} value={s}>{s.toUpperCase()}</option>)}</select></div>
        <select className="w-full rounded-md border bg-background p-2" aria-label="Semáforo de origem" disabled={loading} value={selected} onChange={e=>choose(e.target.value)}><option value="">{loading?"CARREGANDO ACERVO...":"SELECIONE O SEMÁFORO DE ORIGEM"}</option>{source&&!filtered.some(s=>s.key===source.key)&&<option value={source.key}>{source.id} — {source.endereco.toUpperCase()}</option>}{filtered.map(s=><option key={s.key} value={s.key}>{s.id} — {s.endereco.toUpperCase()}</option>)}</select>
        {!loading&&!filtered.length&&!listError&&<p className="text-sm text-muted-foreground">NENHUM SEMÁFORO ENCONTRADO.</p>}
        {previewLoading&&<p className="text-sm">CARREGANDO AGENDAMENTO...</p>}{error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
        {prepared&&origin&&<>
          <div className="rounded-md border bg-muted/40 p-3 text-sm"><strong>{prepared.count} HORÁRIO(S) NA ORIGEM</strong><p className="mt-1">A importação substituirá todos os horários do rascunho atual. Os ciclos exibidos após importar serão os dos planos do destino.</p></div>
          {prepared.errors.length>0&&<div role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{prepared.errors.map((e,i)=><p key={i}>{e}</p>)}</div>}
          {prepared.missing.length>0&&<div role="alert" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><strong>DEFINA A CORRESPONDÊNCIA: {prepared.missing.join(", ")}</strong><p>Escolha um plano do destino ou um modo especial para cada identificação sem correspondência. Nenhum plano regular será criado automaticamente.</p></div>}
          <div className="rounded-lg border p-3 space-y-3"><h3 className="font-semibold">CORRESPONDÊNCIA DOS PLANOS — ORIGEM → DESTINO</h3><p className="text-sm text-muted-foreground">Os planos com identificação igual são selecionados inicialmente. Você pode escolher outro plano ou modo especial para qualquer identificação da origem. Todos os dias e horários correspondentes serão convertidos juntos.</p>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 text-xs font-semibold"><span>SEMÁFORO DE ORIGEM</span><span>SEMÁFORO ATUAL</span></div>
          {used.map(k=><div key={k} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 border-t pt-2"><div><strong className="text-sm">{name(k)}</strong><p className="text-xs text-muted-foreground">{cycleLabel(k,preview?.plans??[])} · {Object.values(origin.agenda).flat().filter(e=>planKey(e.nomePlano)===k).length} horário(s)</p></div><select aria-label={"Destino de "+name(k)} className="w-full rounded border bg-background p-2 text-sm" value={choice(k)} onChange={e=>setMapping(old=>({...old,[k]:e.target.value}))}><option value="">SELECIONE UM PLANO</option>{choices.map(p=><option key={p.planId} value={planKey(p.planId)}>{name(planKey(p.planId))} — {cycleLabel(p.planId,choices)}{!plans.some(x=>planKey(x.planId)===planKey(p.planId))?" (ADICIONAR MODO)":""}</option>)}</select></div>)}
          {remapped&&<p className="text-sm text-amber-800 dark:text-amber-300">Atenção: há planos ou modos diferentes da origem. Confira a correspondência e a prévia do destino antes de importar.</p>}</div>
          {prepared.addedModes.length>0&&<p className="rounded border border-amber-300 p-3 text-sm">Serão adicionados ao rascunho somente os modos especiais utilizados: {prepared.addedModes.map(p=>name(p.planId)).join(", ")}. Nenhum tempo de plano regular será alterado.</p>}
          <AgendaSemanal agenda={origin.agenda} plans={preview?.plans??[]} title="PRÉVIA DO AGENDAMENTO DE ORIGEM"/>
          {canImport&&<AgendaSemanal agenda={prepared.agenda} plans={choices} title="PRÉVIA NO DESTINO — CICLOS LOCAIS"/>}
        </>}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="button" disabled={!canImport} onClick={()=>{if(prepared&&canImport&&window.confirm("Substituir todos os horários do rascunho atual pelo agendamento selecionado?"+(remapped?" Confira as correspondências: "+used.map(k=>name(k)+" → "+name(choice(k))).join("; "):"")))onImport(prepared.agenda,prepared.addedModes);}}>Importar agendamento</Button></div>
    </DialogContent>
  </Dialog>;
}
