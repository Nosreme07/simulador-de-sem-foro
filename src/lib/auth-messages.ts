/** Turns backend sign-in errors into a message a person can act on. */
export function describeAuthError(error: unknown): string {
  const raw =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : error instanceof Error
        ? error.message
        : String(error ?? "");

  const known: Array<[RegExp, string]> = [
    [/invalid login credentials/i, "E-mail ou senha incorretos. Tente de novo."],
    [/email not confirmed/i, "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada."],
    [/email already registered/i, "Este e-mail já tem uma conta. Faça login ou recupere a senha."],
    [/already registered/i, "Este e-mail já tem uma conta. Faça login ou recupere a senha."],
    [/password should be at least/i, "A senha precisa ter pelo menos 6 caracteres."],
    [
      /known to be weak|too weak|easy to guess|leaked password/i,
      "Essa senha é fácil de adivinhar. Escolha uma mais forte.",
    ],
    [/invalid email address/i, "Digite um e-mail válido."],
    [
      /email address is not allowed/i,
      "Este e-mail não é aceito. Use um endereço real, de um provedor comum.",
    ],
    [/rate limit/i, "Muitas tentativas. Aguarde um pouco e tente de novo."],
    [/failed to fetch|networkerror/i, "Sem conexão com o servidor. Tente novamente."],
  ];

  for (const [pattern, message] of known) {
    if (pattern.test(raw)) return message;
  }

  return raw || "Algo deu errado. Tente novamente.";
}
