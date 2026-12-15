import { and, desc, eq, gte, lt, sql } from "drizzle-orm";

import { type DateRange, rangeToInstants } from "@/lib/dates";
import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";

/** Quantas categorias o "Top categorias" da Início mostra. */
export const TOP_CATEGORIES_LIMIT = 5;

/** Soma de uma categoria de saída no período; `category` nulo = "A categorizar". */
export type CategoryExpenseTotal = Awaited<
  ReturnType<typeof listTopExpenseCategories>
>[number];

/**
 * Categorias com mais gasto no período, da maior para a menor. As saídas sem
 * categoria entram juntas, com `category` nulo. O `userId` vem sempre da
 * sessão.
 */
export async function listTopExpenseCategories(
  userId: string,
  range: DateRange,
  limit = TOP_CATEGORIES_LIMIT,
) {
  const { start, end } = rangeToInstants(range);
  // `sum` de integer volta como bigint (texto); cabe com folga num number.
  const totalCents = sql<number>`sum(${transactions.amountCents})`.mapWith(
    Number,
  );

  const rows = await db
    .select({
      totalCents,
      categoryId: categories.id,
      name: categories.name,
      icon: categories.icon,
      color: categories.color,
    })
    .from(transactions)
    .leftJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, userId),
      ),
    )
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "expense"),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    )
    .groupBy(categories.id, categories.name, categories.icon, categories.color)
    .orderBy(desc(totalCents), categories.name)
    .limit(limit);

  return rows.map(({ totalCents, categoryId, name, icon, color }) => ({
    totalCents,
    category:
      categoryId && name && icon && color
        ? { id: categoryId, name, icon, color }
        : null,
  }));
}
