import { createFileRoute, Link } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth/AuthShell";
export const Route = createFileRoute("/reset-password")({ component: Page });
function Page() {
  return <AuthShell title="Recuperação de senha" subtitle="Utilize o link enviado pelo Firebase ao seu e-mail ou solicite um novo."><Link className="underline" to="/forgot-password">Voltar</Link></AuthShell>;
}
