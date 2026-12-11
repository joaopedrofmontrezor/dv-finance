export type AuthErrorLike = {
  status?: number;
  code?: string;
};

/** Mensagem amigável, em pt-BR, para uma falha de login. */
export function getSignInErrorMessage(error: AuthErrorLike | null | undefined) {
  if (error?.status === 429) {
    return "Muitas tentativas seguidas. Aguarde alguns segundos e tente de novo.";
  }

  switch (error?.code) {
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_PASSWORD":
    case "USER_NOT_FOUND":
      return "E-mail ou senha incorretos.";
    case "INVALID_EMAIL":
      return "Informe um e-mail válido.";
  }

  if (error?.status === 401) return "E-mail ou senha incorretos.";

  return "Não foi possível entrar agora. Tente de novo em instantes.";
}

export const NETWORK_ERROR_MESSAGE =
  "Sem conexão com o servidor. Confira a internet e tente de novo.";
