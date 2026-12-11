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

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Definir nova senha — Verdejante" },
      {
        name: "description",
        content: "Escolha uma nova senha para sua conta Verdejante.",
      },
      { property: "og:title", content: "Definir nova senha — Verdejante" },
      {
        property: "og:description",
        content: "Escolha uma nova senha para sua conta Verdejante.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [fromRecoveryLink, setFromRecoveryLink] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // The recovery link lands here with type=recovery in the URL hash, which is
  // what tells us this visit came from the email and not from a stray click.
  useEffect(() => {
    setFromRecoveryLink(window.location.hash.includes("type=recovery"));
  }, []);

  const canReset = fromRecoveryLink || !!session;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (password !== confirm) {
      toast.error("As senhas não conferem.");
      return;
    }

    setSubmitting(true);

    // A recovery session is exempt from the current-password check, so this
    // page must not send current_password.
    const { error } = await supabase.auth.updateUser({ password });

    if (error) {
      setSubmitting(false);
      toast.error(describeAuthError(error));
      return;
    }

    toast.success("Senha atualizada.");
    await supabase.auth.signOut();
    void navigate({ to: "/login", replace: true });
  }

  if (!loading && !canReset) {
    return (
      <AuthShell
        title="Link inválido"
        subtitle="Esse link de recuperação já expirou ou foi aberto fora do e-mail. Solicite um novo."
        footer={
          <>
            Voltar para{" "}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              entrar
            </Link>
          </>
        }
      >
        <Button className="w-full" asChild>
          <Link to="/forgot-password">Solicitar novo link</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Nova senha"
      subtitle="Escolha uma senha com pelo menos 6 caracteres."
      footer={
        <>
          Desistiu?{" "}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Voltar para o login
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="password">Nova senha</Label>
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
          <Label htmlFor="confirm">Confirmar nova senha</Label>
          <Input
            id="confirm"
            className="field-input"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            placeholder="Repita a nova senha"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? "Salvando…" : "Salvar nova senha"}
        </Button>
      </form>
    </AuthShell>
  );
}
