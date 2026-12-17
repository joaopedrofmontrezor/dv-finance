import { Money } from "@/components/money";
import { CategoryIcon } from "@/features/categories/components/category-icon";
import { barWidthPercent } from "@/features/reports/bars";
import { cn } from "@/lib/utils";

import { BUDGET_STATUS_LABELS, type BudgetStatus } from "../progress";
import type { BudgetItem } from "../queries";

/** Cores de cada situação: verde (ok), âmbar (atenção), vermelho (estourou). */
const STATUS_CLASSES: Record<BudgetStatus, { bar: string; text: string }> = {
  ok: { bar: "bg-income", text: "text-muted-foreground" },
  warning: {
    bar: "bg-amber-500 dark:bg-amber-400",
    text: "text-amber-700 dark:text-amber-400",
  },
  over: { bar: "bg-expense", text: "text-expense" },
};

/**
 * Conteúdo de uma meta: categoria, situação com o %, barra de progresso, gasto
 * e limite, quanto resta e, com `detailed`, a média diária disponível. O botão
 * de olho esconde os valores; o %, a barra e a situação continuam. A situação
 * aparece em texto, não só na cor. Funciona em Server e Client Components.
 */
export function BudgetSummary({
  budget,
  detailed = false,
}: {
  budget: BudgetItem;
  /** Mostra a média diária disponível (tela de Metas). */
  detailed?: boolean;
}) {
  const { category, progress } = budget;
  const { status, percent, spentCents, limitCents, remainingCents } = progress;
  const classes = STATUS_CLASSES[status];

  return (
    <span className="flex min-w-0 flex-1 items-start gap-3">
      <CategoryIcon icon={category.icon} color={category.color} />

      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-baseline justify-between gap-3">
          <span className="truncate text-sm font-medium">{category.name}</span>
          <span
            className={cn(
              "shrink-0 text-sm font-semibold tabular-nums",
              classes.text,
            )}
          >
            {status === "ok" ? (
              <span className="sr-only">{BUDGET_STATUS_LABELS.ok}, </span>
            ) : (
              `${BUDGET_STATUS_LABELS[status]} · `
            )}
            {percent}%
          </span>
        </span>

        <span aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
          <span
            className={cn("block h-full rounded-full", classes.bar)}
            style={{ width: `${barWidthPercent(spentCents, limitCents)}%` }}
          />
        </span>

        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span>
            <Money cents={spentCents} /> de <Money cents={limitCents} />
          </span>
          {remainingCents > 0 ? (
            <span>
              Resta <Money cents={remainingCents} />
            </span>
          ) : remainingCents === 0 ? (
            <span className="text-expense">Limite atingido</span>
          ) : (
            <span className="text-expense">
              Passou <Money cents={-remainingCents} />
            </span>
          )}
        </span>

        {detailed && progress.dailyAvailableCents !== null ? (
          <span className="text-xs text-muted-foreground">
            <Money cents={progress.dailyAvailableCents} /> por dia até o fim do
            mês
          </span>
        ) : null}
      </span>
    </span>
  );
}
