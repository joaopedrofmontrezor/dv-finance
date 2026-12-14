import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";
import type { NormalizedMerchant } from "@/lib/merchant";

import { suggestionKeys } from "./rules";

/** Categoria sugerida, como o endpoint do Apple Pay precisa. */
export type SuggestedCategory = { id: string; name: string };

/**
 * Sugere a categoria de uma compra (SPEC §5.5):
 * 1. histórico: a categoria do lançamento mais recente do usuário no mesmo
 *    estabelecimento; se ela estiver arquivada, vale o lançamento anterior;
 * 2. dica do prefixo (ex.: `ifd*` → `food`);
 * 3. primeira regra por palavra-chave que casar;
 * 4. `null` ("A categorizar").
 *
 * Só sugere categorias de saída ativas do próprio usuário. O `userId` vem
 * sempre do token de API ou da sessão, nunca do cliente.
 */
export async function suggestCategory(
  userId: string,
  merchant: NormalizedMerchant,
): Promise<SuggestedCategory | null> {
  const fromHistory = await categoryFromHistory(userId, merchant.name);
  if (fromHistory) return fromHistory;

  const keys = suggestionKeys(merchant);
  if (keys.length === 0) return null;

  const rows = await db
    .select({ id: categories.id, name: categories.name, key: categories.key })
    .from(categories)
    .where(
      and(
        eq(categories.userId, userId),
        eq(categories.type, "expense"),
        isNull(categories.archivedAt),
        inArray(categories.key, keys),
      ),
    );

  for (const key of keys) {
    const row = rows.find((category) => category.key === key);
    if (row) return { id: row.id, name: row.name };
  }
  return null;
}

/** Passo 1: lançamento categorizado mais recente com categoria ativa. */
async function categoryFromHistory(
  userId: string,
  merchantNormalized: string,
): Promise<SuggestedCategory | null> {
  if (!merchantNormalized) return null;

  const [row] = await db
    .select({ id: categories.id, name: categories.name })
    .from(transactions)
    .innerJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, userId),
        eq(categories.type, "expense"),
        isNull(categories.archivedAt),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.merchantNormalized, merchantNormalized),
        isNotNull(transactions.categoryId),
      ),
    )
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
    .limit(1);

  return row ?? null;
}
