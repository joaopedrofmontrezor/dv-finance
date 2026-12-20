import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { apiTokens } from "@/lib/db/schema";

import { hashApiToken, parseBearerToken } from "./token";

/** Token de API autenticado: o dono e o id (chave do rate limit, #74). */
export type AuthenticatedApiToken = { userId: string; tokenId: string };

/**
 * Marca o uso do token ativo com esse hash e devolve o dono e o id dele, ou
 * `null` se não houver (desconhecido ou revogado).
 */
export type MarkApiTokenUsed = (
  tokenHash: string,
  now: Date,
) => Promise<AuthenticatedApiToken | null>;

/**
 * Busca e marca o uso numa consulta só: só um token não revogado é atualizado,
 * e o `user_id` e o `id` dele voltam no `returning`.
 */
const markApiTokenUsedInDb: MarkApiTokenUsed = async (tokenHash, now) => {
  const [row] = await db
    .update(apiTokens)
    .set({ lastUsedAt: now })
    .where(and(eq(apiTokens.tokenHash, tokenHash), isNull(apiTokens.revokedAt)))
    .returning({ userId: apiTokens.userId, tokenId: apiTokens.id });
  return row ?? null;
};

/**
 * Autentica quem chama de fora (o Atalho do iPhone) pelo cabeçalho
 * `Authorization: Bearer dvf_…` (SPEC §5.2, §9). Devolve o dono e o id do
 * token, ou `null` se o token faltar, for malformado, desconhecido ou revogado.
 * Atualiza `last_used_at` a cada uso.
 *
 * O banco só vê o hash. Nada aqui é logado: nem o token, nem o hash, nem o
 * cabeçalho. Erro de banco sobe para quem chamou responder 500.
 */
export async function authenticateApiToken(
  request: Request,
  markUsed: MarkApiTokenUsed = markApiTokenUsedInDb,
  now: Date = new Date(),
): Promise<AuthenticatedApiToken | null> {
  const token = parseBearerToken(request.headers.get("authorization"));
  if (!token) return null;
  return markUsed(hashApiToken(token), now);
}
