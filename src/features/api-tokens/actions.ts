"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { apiTokens } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";

import { apiTokenIdSchema, apiTokenNameSchema } from "./schemas";
import { apiTokenPrefix, generateApiToken, hashApiToken } from "./token";

export type CreateApiTokenResult =
  | {
      ok: true;
      /** O token em si: só existe nesta resposta, para ser exibido uma vez. */
      token: string;
    }
  | { ok: false; error: string; fieldError?: string };

export type RevokeApiTokenResult = { ok: true } | { ok: false; error: string };

const SETTINGS_PATH = "/ajustes/tokens";

/**
 * Gera um token para o usuário da sessão. Só o hash e o prefixo vão para o
 * banco; o token volta uma única vez, na resposta, e não é logado.
 */
export async function createApiToken(
  name: unknown,
): Promise<CreateApiTokenResult> {
  const user = await requireUser();

  const parsed = apiTokenNameSchema.safeParse(name);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Informe um nome.";
    return { ok: false, error: message, fieldError: message };
  }

  const token = generateApiToken();
  try {
    await db.insert(apiTokens).values({
      userId: user.id,
      name: parsed.data,
      tokenHash: hashApiToken(token),
      prefix: apiTokenPrefix(token),
    });
  } catch (error) {
    // O erro do Drizzle traz os parâmetros da consulta (o hash): loga só a causa.
    console.error("[api-tokens] falha ao criar token", describeError(error));
    return { ok: false, error: "Não foi possível gerar. Tente de novo." };
  }

  revalidatePath(SETTINGS_PATH);
  return { ok: true, token };
}

/**
 * Revoga um token ativo do usuário da sessão: ele para de funcionar na hora.
 * A linha fica no banco, com `revoked_at`.
 */
export async function revokeApiToken(
  id: unknown,
): Promise<RevokeApiTokenResult> {
  const user = await requireUser();

  const parsedId = apiTokenIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  try {
    const revoked = await db
      .update(apiTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(apiTokens.id, parsedId.data),
          eq(apiTokens.userId, user.id),
          isNull(apiTokens.revokedAt),
        ),
      )
      .returning({ id: apiTokens.id });
    if (revoked.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[api-tokens] falha ao revogar token", error);
    return { ok: false, error: "Não foi possível revogar. Tente de novo." };
  }

  revalidatePath(SETTINGS_PATH);
  return { ok: true };
}

const NOT_FOUND = "Token não encontrado.";

/** Nome e mensagem da causa do erro, sem a consulta nem os parâmetros. */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "erro desconhecido";
  const cause = error.cause instanceof Error ? error.cause : error;
  return `${cause.name}: ${cause.message}`;
}
