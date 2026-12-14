import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth/AuthShell";
export const Route = createFileRoute("/reset-password")({ component: Page, head:()=>({meta:[{title:"Redefinir senha — Simulador Semafórico"},{name:"description",content:"Recupere o acesso à sua conta no Simulador Semafórico."},{property:"og:title",content:"Redefinir senha — Simulador Semafórico"},{property:"og:description",content:"Recupere o acesso à sua conta no Simulador Semafórico."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}]}) });
function Page() {
  return <AuthShell title="Recuperação de senha" subtitle="Utilize o link enviado pelo Firebase ao seu e-mail ou solicite um novo."><Link className="underline" to="/forgot-password">Voltar</Link></AuthShell>;
}
