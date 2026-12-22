import { desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { passkey } from "@/lib/db/schema";

export type PasskeyItem = Awaited<ReturnType<typeof listPasskeys>>[number];

/**
 * Passkeys do usuário, da mais nova para a mais antiga. Só o que a lista
 * mostra: a chave pública e o id da credencial não saem daqui. O `userId` vem
 * sempre da sessão.
 */
export async function listPasskeys(userId: string) {
  return db
    .select({
      id: passkey.id,
      name: passkey.name,
      createdAt: passkey.createdAt,
    })
    .from(passkey)
    .where(eq(passkey.userId, userId))
    .orderBy(desc(passkey.createdAt), desc(passkey.id));
}
