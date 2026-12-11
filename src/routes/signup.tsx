import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { describeAuthError } from "@/lib/auth-messages";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Criar conta — Verdejante" },
      {
        name: "description",
        content: "Crie sua conta Verdejante com e-mail e senha.",
      },
      { property: "og:title", content: "Criar conta — Verdejante" },
      {
        property: "og:description",
        content: "Crie sua conta Verdejante com e-mail e senha.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && user) void navigate({ to: "/", replace: true });
  }, [loading, user, navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }

    setSubmitting(true);

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });

    if (error) {
      setSubmitting(false);
      toast.error(describeAuthError(error));
      return;
    }

    // Email confirmation is on, so signUp returns no session: the account is
    // only usable after the person clicks the link we just sent.
    if (!data.session) {
      setSentTo(email);
      setSubmitting(false);
      return;
    }

    toast.success("Conta criada.");
    void navigate({ to: "/", replace: true });
  }

  if (sentTo) {
    return (
      <AuthShell
        title="Confirme seu e-mail"
        subtitle={`Enviamos um link de confirmação para ${sentTo}. Clique nele para ativar sua conta.`}
        footer={
          <>
            Já confirmou?{" "}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              Entrar
            </Link>
          </>
        }
      >
        <Button variant="secondary" className="w-full" asChild>
          <Link to="/login">Ir para o login</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Criar conta"
      subtitle="Só e-mail e senha. Leva menos de um minuto."
      footer={
        <>
          Já tem uma conta?{" "}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Entrar
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            className="field-input"
            type="email"
            autoComplete="email"
            required
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            className="field-input"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            placeholder="Pelo menos 6 caracteres"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirm">Confirmar senha</Label>
          <Input
            id="confirm"
            className="field-input"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            placeholder="Repita a senha"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? "Criando conta…" : "Criar conta"}
        </Button>
      </form>
    </AuthShell>
  );
}
