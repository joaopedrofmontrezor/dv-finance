import { createHash, randomBytes } from "node:crypto";

/** Todo token começa assim (SPEC §4). */
export const API_TOKEN_PREFIX = "dvf_";

/** 32 bytes aleatórios viram 43 caracteres em base64url (sem `=`). */
const RANDOM_BYTES = 32;
const ENCODED_LENGTH = 43;

/** Caracteres do token, depois do `dvf_`, guardados para identificar na lista. */
const VISIBLE_CHARS = 6;

const TOKEN_PATTERN = new RegExp(
  `^${API_TOKEN_PREFIX}[A-Za-z0-9_-]{${ENCODED_LENGTH}}$`,
);

/** Novo token: `dvf_` + 32 bytes aleatórios em base64url. Nunca vai para o banco. */
export function generateApiToken(): string {
  return API_TOKEN_PREFIX + randomBytes(RANDOM_BYTES).toString("base64url");
}

/** SHA-256 do token, em hex: é o que fica salvo e o que se busca no banco. */
export function hashApiToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Começo do token (`dvf_AbC123`), para a lista mostrar `dvf_AbC123…`. */
export function apiTokenPrefix(token: string): string {
  return token.slice(0, API_TOKEN_PREFIX.length + VISIBLE_CHARS);
}

/** Se o texto tem o formato de um token (`dvf_` + 43 caracteres base64url). */
export function isApiTokenFormat(value: string): boolean {
  return TOKEN_PATTERN.test(value);
}

/**
 * Token do cabeçalho `Authorization: Bearer <token>`, ou `null` se faltar, for
 * de outro esquema ou não tiver o formato de um token. O esquema ignora
 * maiúsculas. Nunca logar o cabeçalho.
 */
export function parseBearerToken(authorization: string | null): string | null {
  if (!authorization) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(authorization.trim());
  if (!match) return null;
  const token = match[1];
  return isApiTokenFormat(token) ? token : null;
}
