import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { cn } from "@/lib/utils";

/**
 * Shared frame for every auth screen: the wordmark up top, the card in the
 * middle, and one line of text under it pointing at the next step.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  className,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <div className="auth-backdrop flex min-h-screen flex-col bg-background px-5 py-10 sm:px-8">
      <header className="mx-auto w-full max-w-md">
        <Link to="/" className="auth-wordmark text-lg font-semibold text-foreground no-underline">
          Simulador Semafórico
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center py-10">
        <section
          className={cn("auth-card w-full max-w-md px-6 py-8 sm:px-9 sm:py-10", className)}
        >
          <h1 className="auth-wordmark text-3xl font-semibold text-foreground">{title}</h1>
          {subtitle ? (
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
          ) : null}
          <div className="mt-7">{children}</div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-md text-center text-sm text-muted-foreground">
        {footer}
      </footer>
    </div>
  );
}
