import { and, eq, gte, isNull, lt, type SQL, sql } from "drizzle-orm";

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
 * Metas do usuário com o gasto no mês de `dateKey` (São Paulo). O gasto usa o
 * mesmo intervalo do extrato, então bate com o extrato do mês filtrado pela
 * categoria. Metas de categoria arquivada ficam de fora. `filter` restringe
 * as metas (ex.: uma categoria só).
 */
function selectBudgetRows(userId: string, dateKey: string, filter?: SQL) {
  const { start, end } = rangeToInstants(getPeriodRange("month", dateKey));
  // `sum` de integer volta como bigint (texto); cabe com folga num number.
  const spentCents =
    sql<number>`coalesce(sum(${transactions.amountCents}), 0)`.mapWith(Number);

  return (
    db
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
      .where(and(eq(budgets.userId, userId), filter))
      // As duas chaves primárias bastam: o Postgres deduz as outras colunas.
      .groupBy(budgets.id, categories.id)
  );
}

/**
 * Metas do usuário com o gasto do mês de `today` (São Paulo), do maior % do
 * limite para o menor. O `userId` vem sempre da sessão.
 */
export async function listBudgets(
  userId: string,
  today: string,
): Promise<BudgetItem[]> {
  const rows = await selectBudgetRows(userId, today);

  return sortBudgets(
    rows.map(({ id, limitCents, spentCents, categoryId, ...category }) => ({
      id,
      category: { id: categoryId, ...category },
      progress: computeBudgetProgress({ spentCents, limitCents }, today),
    })),
  );
}

/** Limite e gasto de uma meta no mês, para o alerta do Atalho (#24). */
export type BudgetAmounts = { limitCents: number; spentCents: number };

/**
 * Meta da categoria com o gasto no mês de `dateKey` (São Paulo), com a mesma
 * conta da tela de Metas. `null` quando a categoria não tem meta ou está
 * arquivada. O `userId` vem sempre do token de API ou da sessão.
 */
export async function getCategoryBudget(
  userId: string,
  categoryId: string,
  dateKey: string,
): Promise<BudgetAmounts | null> {
  const [row] = await selectBudgetRows(
    userId,
    dateKey,
    eq(budgets.categoryId, categoryId),
  );
  return row
    ? { limitCents: row.limitCents, spentCents: row.spentCents }
    : null;
}
