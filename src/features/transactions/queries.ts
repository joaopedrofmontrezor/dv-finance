import { and, desc, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";

/** Lançamento como a lista e o formulário de edição precisam. */
export type TransactionListItem = Awaited<
  ReturnType<typeof listRecentTransactions>
>[number];

/**
 * Últimos lançamentos do usuário, do mais recente para o mais antigo. O
 * `userId` vem sempre da sessão.
 */
export async function listRecentTransactions(userId: string, limit = 20) {
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amountCents: transactions.amountCents,
      description: transactions.description,
      categoryId: transactions.categoryId,
      nature: transactions.nature,
      occurredAt: transactions.occurredAt,
      source: transactions.source,
      notes: transactions.notes,
      category: {
        id: categories.id,
        name: categories.name,
        type: categories.type,
        icon: categories.icon,
        color: categories.color,
        key: categories.key,
      },
    })
    .from(transactions)
    .leftJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, userId),
      ),
    )
    .where(eq(transactions.userId, userId))
    .orderBy(desc(transactions.occurredAt), desc(transactions.createdAt))
    .limit(limit);
}
