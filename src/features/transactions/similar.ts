import { and, eq, isNull, ne, type SQL } from "drizzle-orm";

import { transactions } from "@/lib/db/schema";
import type { TransactionType } from "@/lib/db/schema/transactions";

/**
 * "Aplicar a outros N lançamentos de <estabelecimento>?" (#17). Depois de
 * categorizar um lançamento que tem estabelecimento, o app oferece levar a
 * mesma categoria para os outros **sem categoria** do mesmo estabelecimento.
 */
export type SimilarPrompt = {
  /** Lançamento que acabou de ser categorizado: a categoria sai dele. */
  transactionId: string;
  /** Quantos outros lançamentos sem categoria há no mesmo estabelecimento. */
  count: number;
  /** Como o estabelecimento aparece na pergunta (a descrição do lançamento). */
  merchantLabel: string;
  categoryName: string;
};

/** O lançamento de referência, como a regra precisa. */
export type SimilarSource = {
  id: string;
  type: TransactionType;
  merchantNormalized: string | null;
};

/**
 * Se vale perguntar: a categoria mudou para uma categoria (não para "sem
 * categoria") num lançamento com estabelecimento. Editar outro campo, sem
 * mexer na categoria, não pergunta.
 */
export function shouldOfferApplyToSimilar({
  previousCategoryId,
  nextCategoryId,
  merchantNormalized,
}: {
  previousCategoryId: string | null;
  nextCategoryId: string | null;
  merchantNormalized: string | null;
}): boolean {
  return (
    nextCategoryId !== null &&
    nextCategoryId !== previousCategoryId &&
    Boolean(merchantNormalized?.trim())
  );
}

/**
 * Lançamentos que o reaplicar pode alterar: do mesmo usuário, mesmo
 * estabelecimento normalizado e mesmo tipo, **ainda sem categoria**, fora o
 * próprio lançamento de referência. Quem já tem categoria nunca é alterado,
 * nem que seja de outra.
 *
 * O `userId` vem sempre da sessão. Sem estabelecimento, não há regra:
 * devolve `null` e quem chama não consulta nada.
 */
export function similarUncategorizedConditions(
  userId: string,
  source: SimilarSource,
): SQL | null {
  const merchant = source.merchantNormalized?.trim();
  if (!merchant) return null;

  return (
    and(
      eq(transactions.userId, userId),
      eq(transactions.merchantNormalized, merchant),
      eq(transactions.type, source.type),
      isNull(transactions.categoryId),
      ne(transactions.id, source.id),
    ) ?? null
  );
}

/** Pergunta do diálogo, no singular ou no plural. */
export function applyToSimilarQuestion(
  count: number,
  merchantLabel: string,
): string {
  return count === 1
    ? `Aplicar a outro lançamento de ${merchantLabel}?`
    : `Aplicar a outros ${count} lançamentos de ${merchantLabel}?`;
}

/** Toast depois de reaplicar. */
export function appliedToSimilarMessage(
  count: number,
  categoryName: string,
): string {
  return count === 1
    ? `1 lançamento movido para ${categoryName}.`
    : `${count} lançamentos movidos para ${categoryName}.`;
}
