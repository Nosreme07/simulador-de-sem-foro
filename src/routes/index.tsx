import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/")({ component: Index, head: () => ({meta:[{title:"Simulador Semafórico"}]}) });
const modules = ["Painel", "Acervo", "Programação", "Simulador", "Usuários"] as const;
type Module = typeof modules[number];
type Signal = { id:string; numero:string; endereco:string; bairro:string; subarea:string };
function Index() {
  const {user, loading} = useAuth();
  const [profile, setProfile] = useState<{uid:string; nome:string; perfil:string} | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [page,setPage] = useState<Module>("Painel");
  const [signals,setSignals] = useState<Signal[]>([]);
  const [status,setStatus] = useState("Aguardando consulta.");
  const [filter,setFilter] = useState("");
  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    let active = true;
    getDoc(doc(firebaseClient().db,"usuarios",uid)).then(snap => {
      if (!active) return;
      const data = snap.data();
      if (data && String(data.status ?? "ATIVO").toUpperCase() === "ATIVO" && ["admin","administrador","desenvolvedor","operador"].includes(String(data.perfil).toLowerCase())) {
        setProfile({uid, nome:String(data.nome ?? ""),perfil:String(data.perfil).toLowerCase()});
      } else setProfile(null);
    }).catch(() => {if(active) setProfile(null);}).finally(() => {if(active) setChecked(uid);});
    return () => {active=false;};
  },[uid]);
  const allowed = !!uid && profile?.uid === uid && checked === uid;
  useEffect(() => {
    if (!allowed || page !== "Acervo") return;
    let active = true;
    setStatus("Carregando semáforos...");
    getDocs(collection(firebaseClient().db,"semaforos")).then(snap => {
      if(!active) return;
      setSignals(snap.docs.map(d => { const v=d.data(); return {id:d.id,numero:String(v.id ?? d.id),endereco:String(v.endereco ?? ""),bairro:String(v.bairro ?? ""),subarea:String(v.subarea ?? "")}; }));
      setStatus("Consulta concluída.");
    }).catch(() => {if(active){setSignals([]);setStatus("Não foi possível consultar o acervo. Verifique as permissões do Firestore.");}});
    return () => {active=false;};
  },[allowed,page,uid]);
  async function sair(){try{await signOut(firebaseClient().auth);setPage("Painel");setSignals([]);setProfile(null);setChecked(null);}catch{toast.error("Não foi possível sair.");}}
  if(loading || (uid && checked!==uid)) return <main className="p-8">Carregando acesso...</main>;
  if(!user) return <main className="p-8"><h1 className="text-2xl font-bold">Simulador Semafórico</h1><Link to="/login" className="mt-4 inline-block underline">Entrar no sistema</Link></main>;
  if(!allowed) return <main className="p-8"><h1 className="text-xl font-bold">Acesso não autorizado</h1><p>Verifique seu cadastro com o administrador.</p><Button onClick={sair} className="mt-4">Sair</Button></main>;
  const menu=modules.filter(m=>m!=="Usuários" || ["admin","administrador","desenvolvedor"].includes(profile.perfil));
  const visible=signals.filter(s=>[s.numero,s.endereco,s.bairro,s.subarea].join(" ").toLowerCase().includes(filter.toLowerCase()));
  return <div className="min-h-screen md:flex"><aside className="bg-[#2f3b4c] text-white p-5 md:w-64 md:min-h-screen"><h1 className="font-bold text-lg">Simulador Semafórico</h1><p className="text-xs text-slate-300 mb-6">Gestão e engenharia de tráfego</p><nav className="flex flex-wrap gap-2 md:flex-col">{menu.map(m=><button key={m} onClick={()=>setPage(m)} className={`rounded-md px-3 py-2 text-left ${page===m?"bg-orange-600":"hover:bg-slate-600"}`}>{m}</button>)}</nav><Button variant="outline" className="mt-8 text-slate-900" onClick={sair}>Sair</Button></aside><main className="flex-1 p-5 md:p-8 min-w-0"><header className="mb-6"><p className="text-sm text-muted-foreground">{profile.nome || user.email}</p><h2 className="text-2xl font-bold">{page}</h2></header>{page==="Painel"?<div className="rounded-xl border bg-card p-6"><h3 className="font-bold">Bem-vindo ao Simulador Semafórico</h3><p className="mt-2">Migração em andamento. Selecione o Acervo para consultar os registros existentes.</p></div>:page==="Acervo"?<section className="rounded-xl border bg-card p-4"><p className="text-sm mb-3">{status}</p><input className="border rounded px-3 py-2 w-full mb-4" placeholder="Buscar número, endereço, bairro ou subárea" value={filter} onChange={e=>setFilter(e.target.value)}/><div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr>{["Semáforo","Endereço","Bairro","Subárea"].map(h=><th key={h} className="p-2 border-b">{h}</th>)}</tr></thead><tbody>{visible.map(s=><tr key={s.id} className="border-b"><td className="p-2">{s.numero}</td><td className="p-2">{s.endereco}</td><td className="p-2">{s.bairro}</td><td className="p-2">{s.subarea}</td></tr>)}</tbody></table></div><p className="mt-4 text-sm">{visible.length} registro(s) · somente consulta</p></section>:<section className="rounded-xl border bg-card p-6">Módulo reservado para a próxima etapa da migração.</section>}</main></div>;
}
