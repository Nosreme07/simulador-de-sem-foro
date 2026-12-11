import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { describeAuthError } from "@/lib/auth-messages";

function matchRoute(path: string) {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  return router.matchRoutes(path).at(-1)?.routeId;
}

describe("Auth routing", () => {
  it.each(["/login", "/signup", "/forgot-password", "/reset-password"])(
    "serves a real page at %s",
    (path) => {
      expect(matchRoute(path)).toBeDefined();
      expect(matchRoute(path)).not.toBe(rootRouteId);
    },
  );
});

describe("describeAuthError", () => {
  it("explains wrong credentials in Portuguese", () => {
    expect(describeAuthError(new Error("Invalid login credentials"))).toBe(
      "E-mail ou senha incorretos. Tente de novo.",
    );
  });

  it("tells the person to confirm their email", () => {
    expect(describeAuthError({ message: "Email not confirmed" })).toBe(
      "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.",
    );
  });

  it("says a weak password needs replacing, in Portuguese", () => {
    expect(
      describeAuthError({
        message: "Password is known to be weak and easy to guess, please choose a different one.",
      }),
    ).toBe("Essa senha é fácil de adivinhar. Escolha uma mais forte.");
  });

  it("explains a rejected email domain in Portuguese", () => {
    expect(
      describeAuthError({
        message:
          "This email address is not allowed. Placeholder, reserved, or mistyped domains such as example.com cannot receive email.",
      }),
    ).toBe("Este e-mail não é aceito. Use um endereço real, de um provedor comum.");
  });

  it("keeps an unknown failure readable instead of empty", () => {
    expect(describeAuthError({ message: "something odd" })).toBe("something odd");
    expect(describeAuthError(null)).toBe("Algo deu errado. Tente novamente.");
  });
});
