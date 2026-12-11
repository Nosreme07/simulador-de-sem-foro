import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sendPasswordResetEmail } from "firebase/auth";
import { firebaseClient } from "@/integrations/firebase/client";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Recuperar senha — Simulador Semafórico" },
      {
        name: "description",
        content: "Receba um link por e-mail para criar uma nova senha Simulador Semafórico.",
      },
      { property: "og:title", content: "Recuperar senha — Simulador Semafórico" },
      {
        property: "og:description",
        content: "Receba um link por e-mail para criar uma nova senha Simulador Semafórico.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);

    try {
      await sendPasswordResetEmail(firebaseClient().auth, email.trim());
      setSent(true);
    } catch (error) {
      if ((error as {code?: string}).code === "auth/user-not-found") setSent(true);
      else toast.error("Não foi possível enviar o link. Tente novamente.");
    } finally { setSubmitting(false); }
  }

  if (sent) {
    return (
      <AuthShell
        title="Confira seu e-mail"
        subtitle={`Se ${email} tiver uma conta, você receberá um link para criar uma nova senha.`}
        footer={
          <>
            Voltar para{" "}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              entrar
            </Link>
          </>
        }
      >
        <Button variant="secondary" className="w-full" onClick={() => setSent(false)}>
          Usar outro e-mail
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Recuperar senha"
      subtitle="Digite seu e-mail e enviaremos um link para você criar uma nova senha."
      footer={
        <>
          Lembrou a senha?{" "}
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

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? "Enviando…" : "Enviar link de recuperação"}
        </Button>
      </form>
    </AuthShell>
  );
}
