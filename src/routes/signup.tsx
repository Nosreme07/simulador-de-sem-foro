import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth/AuthShell";
export const Route = createFileRoute("/signup")({ component: Page });
function Page() {
  return <AuthShell title="Cadastro restrito" subtitle="Solicite seu acesso ao administrador do sistema."><Link className="underline" to="/login">Voltar</Link></AuthShell>;
}
