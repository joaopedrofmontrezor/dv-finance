import type { AuthErrorLike } from "@/features/auth/errors";

/**
 * Códigos de quando a pessoa fecha o Face ID / Touch ID ou o sistema recusa a
 * cerimônia. O WebAuthn devolve `NotAllowedError` para cancelamento, tempo
 * esgotado e outras recusas, e o SimpleWebAuthn repassa como
 * `ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY`; o plugin usa `AUTH_CANCELLED` para
 * qualquer outra falha do navegador no login.
 */
const CANCELLED_CODES = new Set([
  "AUTH_CANCELLED",
  "REGISTRATION_CANCELLED",
  "ERROR_CEREMONY_ABORTED",
  "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
]);

/** O endereço não bate com o domínio da passkey (ex.: preview, IP). */
const WRONG_DOMAIN_CODES = new Set([
  "ERROR_INVALID_DOMAIN",
  "ERROR_INVALID_RP_ID",
]);

const RATE_LIMITED =
  "Muitas tentativas seguidas. Aguarde alguns segundos e tente de novo.";

/** Mensagem, em pt-BR, para uma falha no "Entrar com Face ID". */
export function getPasskeySignInErrorMessage(
  error: AuthErrorLike | null | undefined,
): string {
  if (error?.status === 429) return RATE_LIMITED;

  const code = error?.code ?? "";
  if (CANCELLED_CODES.has(code)) {
    return "O Face ID foi cancelado. Tente de novo ou entre com a senha.";
  }
  if (code === "PASSKEY_NOT_FOUND") {
    return "Essa passkey não está mais cadastrada. Entre com a senha e cadastre de novo em Ajustes.";
  }
  if (WRONG_DOMAIN_CODES.has(code)) {
    return "O Face ID não funciona neste endereço. Entre com a senha.";
  }

  return "Não foi possível entrar com Face ID. Tente de novo ou entre com a senha.";
}

/** Mensagem, em pt-BR, para uma falha ao cadastrar a passkey em Ajustes. */
export function getPasskeyRegistrationErrorMessage(
  error: AuthErrorLike | null | undefined,
): string {
  if (error?.status === 429) return RATE_LIMITED;

  const code = error?.code ?? "";
  if (code === "SESSION_NOT_FRESH") {
    return "Por segurança, entre de novo com a senha para cadastrar uma passkey.";
  }
  if (code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
    return "Este aparelho já tem uma passkey cadastrada.";
  }
  if (CANCELLED_CODES.has(code)) return "Cadastro cancelado.";
  if (WRONG_DOMAIN_CODES.has(code)) {
    return "A passkey não funciona neste endereço.";
  }

  return "Não foi possível cadastrar a passkey. Tente de novo.";
}

/** Se a falha do cadastro pede para entrar de novo com a senha. */
export function needsFreshSignIn(error: AuthErrorLike | null | undefined) {
  return error?.code === "SESSION_NOT_FRESH";
}
