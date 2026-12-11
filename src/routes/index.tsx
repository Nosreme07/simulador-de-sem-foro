import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Verdejante — Sua conta" },
      {
        name: "description",
        content: "Acesse sua conta Verdejante e veja com quem você entrou.",
      },
      { property: "og:title", content: "Verdejante — Sua conta" },
      {
        property: "og:description",
        content: "Acesse sua conta Verdejante e veja com quem você entrou.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) void navigate({ to: "/login", replace: true });
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <Screen>
        <p className="text-sm text-muted-foreground">Carregando…</p>
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen>
        <p className="text-sm text-muted-foreground">Levando você para o login…</p>
      </Screen>
    );
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Não foi possível sair. Tente de novo.");
      return;
    }
    toast.success("Você saiu da conta.");
    void navigate({ to: "/login", replace: true });
  }

  return (
    <Screen>
      <div className="auth-card w-full max-w-md px-7 py-9 text-center">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Conta ativa
        </p>
        <h1 className="auth-wordmark mt-3 text-3xl font-semibold text-foreground">
          Olá, {user.email}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Você está conectado nesta conta.
        </p>
        <Button variant="outline" className="mt-7 w-full" onClick={handleSignOut}>
          Sair
        </Button>
      </div>
    </Screen>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="auth-backdrop flex min-h-screen flex-col bg-background px-5 py-10 sm:px-8">
      <header className="mx-auto w-full max-w-md">
        <Link to="/" className="auth-wordmark text-lg font-semibold text-foreground no-underline">
          Verdejante
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center">{children}</main>
    </div>
  );
}
