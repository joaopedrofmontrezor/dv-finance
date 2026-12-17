import { and, eq, gte, isNull, lt, sql } from "drizzle-orm";

import { getPeriodRange, rangeToInstants } from "@/lib/dates";
import { db } from "@/lib/db";
import { budgets, categories, transactions } from "@/lib/db/schema";

import {
  type BudgetProgress,
  computeBudgetProgress,
  sortBudgets,
} from "./progress";

/** Meta como a tela de Metas e o card da Início precisam. */
export type BudgetItem = {
  id: string;
  category: {
    id: string;
    name: string;
    icon: string;
    color: string;
    key: string | null;
  };
  progress: BudgetProgress;
};

/**
 * Metas do usuário com o gasto do mês de `today` (São Paulo), do maior % do
 * limite para o menor. O gasto usa o mesmo intervalo do extrato, então bate
 * com o extrato do mês filtrado pela categoria. Metas de categoria arquivada
 * ficam de fora até ela ser desarquivada. O `userId` vem sempre da sessão.
 */
export async function listBudgets(
  userId: string,
  today: string,
): Promise<BudgetItem[]> {
  const { start, end } = rangeToInstants(getPeriodRange("month", today));
  // `sum` de integer volta como bigint (texto); cabe com folga num number.
  const spentCents =
    sql<number>`coalesce(sum(${transactions.amountCents}), 0)`.mapWith(Number);

  const rows = await db
    .select({
      id: budgets.id,
      limitCents: budgets.limitCents,
      categoryId: categories.id,
      name: categories.name,
      icon: categories.icon,
      color: categories.color,
      key: categories.key,
      spentCents,
    })
    .from(budgets)
    .innerJoin(
      categories,
      and(
        eq(categories.id, budgets.categoryId),
        eq(categories.userId, userId),
        eq(categories.type, "expense"),
        isNull(categories.archivedAt),
      ),
    )
    .leftJoin(
      transactions,
      and(
        eq(transactions.categoryId, budgets.categoryId),
        eq(transactions.userId, userId),
        eq(transactions.type, "expense"),
        gte(transactions.occurredAt, start),
        lt(transactions.occurredAt, end),
      ),
    )
    .where(eq(budgets.userId, userId))
    // As duas chaves primárias bastam: o Postgres deduz as outras colunas.
    .groupBy(budgets.id, categories.id);

  return sortBudgets(
    rows.map(({ id, limitCents, spentCents, categoryId, ...category }) => ({
      id,
      category: { id: categoryId, ...category },
      progress: computeBudgetProgress({ spentCents, limitCents }, today),
    })),
  );
}
