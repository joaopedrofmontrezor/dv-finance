"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { passkey } from "@/lib/db/schema";
import { describeError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

import { passkeyIdSchema } from "./schemas";

export type DeletePasskeyResult = { ok: true } | { ok: false; error: string };

const SETTINGS_PATH = "/ajustes/passkeys";
const NOT_FOUND = "Passkey não encontrada.";

/**
 * Remove uma passkey do usuário da sessão: ela deixa de entrar na hora. A senha
 * continua valendo, então dá para remover todas. O cadastro não passa por aqui:
 * é a cerimônia do WebAuthn, no navegador, pelo `authClient` (#75).
 */
export async function deletePasskey(id: unknown): Promise<DeletePasskeyResult> {
  const user = await requireUser();

  const parsedId = passkeyIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  try {
    const deleted = await db
      .delete(passkey)
      .where(and(eq(passkey.id, parsedId.data), eq(passkey.userId, user.id)))
      .returning({ id: passkey.id });
    if (deleted.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[passkeys] falha ao remover passkey", describeError(error));
    return { ok: false, error: "Não foi possível remover. Tente de novo." };
  }

  revalidatePath(SETTINGS_PATH);
  return { ok: true };
}
