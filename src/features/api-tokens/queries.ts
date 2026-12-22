import { and, desc, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { apiTokens } from "@/lib/db/schema";

export type ApiTokenItem = Awaited<ReturnType<typeof listApiTokens>>[number];

/**
 * Tokens ativos do usuário, do mais novo para o mais antigo. Os revogados
 * ficam no banco, mas não aparecem. O hash nunca sai daqui. O `userId` vem
 * sempre da sessão.
 */
export async function listApiTokens(userId: string) {
  return db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      createdAt: apiTokens.createdAt,
      lastUsedAt: apiTokens.lastUsedAt,
      rateLimitedAt: apiTokens.rateLimitedAt,
    })
    .from(apiTokens)
    .where(and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt)))
    .orderBy(desc(apiTokens.createdAt));
}
