import { useEffect, useState } from "react";
import { collection, doc, getDocs, getDoc } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AgendaSemanal } from "./AgendaSemanal";
import { prepareImport } from "./importAgenda";
import type { Evento } from "./Programacao";
import type { Plano } from "./model";

type Source={key:string;id:string;endereco:string;subarea:string};
type Preview={raw:unknown;plans:Plano[]};
export function ImportarAgendamento({destination,plans,onClose,onImport}:{destination:string;plans:Plano[];onClose:()=>void;onImport:(agenda:Record<string,Evento[]>)=>void}){
  const [sources,setSources]=useState<Source[]>([]);
  const [search,setSearch]=useState("");
  const [area,setArea]=useState("");
  const [selected,setSelected]=useState("");
  const [loading,setLoading]=useState(true);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [previewLoading,setPreviewLoading]=useState(false);
  const [listError,setListError]=useState("");
  const [error,setError]=useState("");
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
  const prepared=preview?prepareImport(preview.raw,plans):null;
  const origin=preview?prepareImport(preview.raw,preview.plans):null;
  const canImport=!!prepared&&!prepared.errors.length&&!prepared.missing.length&&!previewLoading;
  function choose(key:string){setSelected(key);setPreview(null);setError("");setPreviewLoading(!!key);}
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
          {prepared.missing.length>0&&<div role="alert" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><strong>PLANOS AUSENTES NO DESTINO: {prepared.missing.join(", ")}</strong><p>Cadastre e configure esses planos no semáforo atual antes de importar. Nenhum plano será criado automaticamente.</p></div>}
          <AgendaSemanal agenda={origin.agenda} plans={preview?.plans??[]} title="PRÉVIA DO AGENDAMENTO DE ORIGEM"/>
          {canImport&&<AgendaSemanal agenda={prepared.agenda} plans={plans} title="PRÉVIA NO DESTINO — CICLOS LOCAIS"/>}
        </>}
      </div>
      <div className="flex flex-wrap justify-end gap-2 border-t pt-3"><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button><Button type="button" disabled={!canImport} onClick={()=>{if(prepared&&canImport&&window.confirm("Substituir todos os horários do rascunho atual pelo agendamento selecionado?"))onImport(prepared.agenda);}}>Importar agendamento</Button></div>
    </DialogContent>
  </Dialog>;
}
