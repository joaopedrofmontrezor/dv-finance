import type { Metadata } from "next";
import { Suspense } from "react";

import { BudgetManager } from "@/features/budgets/components/budget-manager";
import { listBudgets } from "@/features/budgets/queries";
import { listCategoryOptions } from "@/features/categories/queries";
import { formatPeriodLabel, todayKey } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Metas · DV Finance",
};

export default function BudgetsPage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-muted-foreground">
          Carregando…
        </p>
      }
    >
      <Budgets />
    </Suspense>
  );
}

/**
 * Metas (SPEC §6, #23): limite mensal por categoria de saída, com o gasto do
 * mês atual. Só o mês atual, sem navegação.
 */
async function Budgets() {
  const user = await requireUser();
  const now = new Date();
  const today = todayKey(now);
  const [budgets, categories] = await Promise.all([
    listBudgets(user.id, today),
    listCategoryOptions(user.id),
  ]);

  const budgeted = new Set(budgets.map((budget) => budget.category.id));
  const availableCategories = categories.expense.filter(
    (category) => !budgeted.has(category.id),
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Gastos de {formatPeriodLabel("month", today, now).toLowerCase()}.
      </p>
      <BudgetManager
        budgets={budgets}
        availableCategories={availableCategories}
        today={today}
      />
    </div>
  );
}
