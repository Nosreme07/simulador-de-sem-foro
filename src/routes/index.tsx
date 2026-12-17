import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { firebaseClient } from "@/integrations/firebase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Acervo } from "@/components/acervo/Acervo";
import { Programacao } from "@/components/programacao/Programacao";
import { Simulador } from "@/components/simulador/Simulador";
import { Usuarios } from "@/components/usuarios/Usuarios";
import { Painel } from "@/components/painel/Painel";

export const Route = createFileRoute("/")({ component: Index, head: () => ({meta:[{title:"Simulador Semafórico"},{name:"description",content:"Gestão do acervo, programação e simulação de redes semafóricas."},{property:"og:title",content:"Simulador Semafórico"},{property:"og:description",content:"Gestão do acervo, programação e simulação de redes semafóricas."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}]}) });
const modules = ["Painel", "Acervo", "Programação", "Simulador", "Usuários"] as const;
type Module = typeof modules[number];
function Index() {
  const {user, loading} = useAuth();
  const [profile, setProfile] = useState<{uid:string; nome:string; perfil:string} | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [page,setPage] = useState<Module>("Painel");
  const [editing,setEditing]=useState(false);
  const [initialSignal,setInitialSignal]=useState("");
  const uid = user?.uid;
  useEffect(()=>{if(!editing)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};window.addEventListener("beforeunload",warn);return ()=>window.removeEventListener("beforeunload",warn);},[editing]);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(firebaseClient().db,"usuarios",uid),snap=>{
      const data=snap.data();
      if(data&&String(data["status"]??"ATIVO").toUpperCase()==="ATIVO"&&["admin","administrador","desenvolvedor","operador"].includes(String(data["perfil"]).trim().toLowerCase())){
        const perfil=String(data["perfil"]).trim().toLowerCase();
        setProfile({uid,nome:String(data["nome"]??""),perfil});
        if(!["admin","administrador"].includes(perfil))setPage(old=>old==="Usuários"?"Painel":old);
      }else setProfile(null);
      setChecked(uid);
    },()=>{setProfile(null);setChecked(uid);});
  },[uid]);
  const allowed = !!uid && profile?.uid === uid && checked === uid;

  async function sair(){if(editing&&!window.confirm("Descartar edição não salva?"))return;try{await signOut(firebaseClient().auth);setEditing(false);setPage("Painel");setProfile(null);setChecked(null);}catch{toast.error("Não foi possível sair.");}}
  if(loading || (uid && checked!==uid)) return <main className="p-8">Carregando acesso...</main>;
  if(!user) return <main className="p-8"><h1 className="text-2xl font-bold">Simulador Semafórico</h1><Link to="/login" className="mt-4 inline-block underline">Entrar no sistema</Link></main>;
  if(!allowed) return <main className="p-8"><h1 className="text-xl font-bold">Acesso não autorizado</h1><p>Verifique seu cadastro com o administrador.</p><Button onClick={sair} className="mt-4">Sair</Button></main>;
  const canManage=["admin","administrador"].includes(profile.perfil);
  const menu=modules.filter(m=>m!=="Usuários" || ["admin","administrador"].includes(profile.perfil));
  return <div className="min-h-screen md:flex"><aside className="bg-[#2f3b4c] text-white p-5 md:w-64 md:min-h-screen"><h1 className="font-bold text-lg">Simulador Semafórico</h1><p className="text-xs text-slate-300 mb-6">Gestão e engenharia de tráfego</p><nav className="flex flex-wrap gap-2 md:flex-col">{menu.map(m=><button key={m} onClick={()=>{if(m===page)return;if(editing&&!window.confirm("Descartar edição não salva?"))return;setEditing(false);setInitialSignal("");setPage(m);}} className={`rounded-md px-3 py-2 text-left ${page===m?"bg-orange-600":"hover:bg-slate-600"}`}>{m}</button>)}</nav><Button variant="outline" className="mt-8 text-slate-900" onClick={sair}>Sair</Button></aside><main className="flex-1 p-5 md:p-8 min-w-0"><header className="mb-6"><p className="text-sm text-muted-foreground">{profile.nome || user.email}</p><h2 className="text-2xl font-bold">{page}</h2></header>{page==="Painel"?<Painel canManage={canManage} onNavigate={(next,key)=>{setInitialSignal(key??"");setPage(next);}}/>:page==="Acervo"?<Acervo key={uid+":"+canManage} canDelete={canManage} canManage={canManage} onOpenProgramming={key=>{setInitialSignal(key);setPage("Programação");}}/>:page==="Programação"?<Programacao key={uid+":"+canManage} initialSignal={initialSignal} canManage={canManage} onEditing={setEditing}/>:page==="Simulador"?<Simulador key={uid+":"+canManage} canManage={canManage}/>:page==="Usuários"&&["admin","administrador"].includes(profile.perfil)?<Usuarios key={uid} uid={user.uid}/>:null}</main></div>;
}
