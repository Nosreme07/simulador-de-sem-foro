import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth/AuthShell";
export const Route = createFileRoute("/signup")({ component: Page, head:()=>({meta:[{title:"Cadastro restrito — Simulador Semafórico"},{name:"description",content:"Solicite acesso ao Simulador Semafórico ao administrador."},{property:"og:title",content:"Cadastro restrito — Simulador Semafórico"},{property:"og:description",content:"Solicite acesso ao Simulador Semafórico ao administrador."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}]}) });
function Page() {
  return <AuthShell title="Cadastro restrito" subtitle="Solicite seu acesso ao administrador do sistema."><Link className="underline" to="/login">Voltar</Link></AuthShell>;
}
