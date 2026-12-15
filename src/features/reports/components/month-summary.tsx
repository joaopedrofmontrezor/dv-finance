import { Equal, TrendingDown, TrendingUp } from "lucide-react";

import { StatementSummary } from "@/features/transactions/components/statement-summary";
import { listStatementDayTotals } from "@/features/transactions/queries";
import { summarizeTotals } from "@/features/transactions/statement";
import { EMPTY_FILTERS } from "@/features/transactions/statement-params";
import {
  formatPeriodLabel,
  formatShortDay,
  getPeriodRange,
  samePeriodLastMonth,
  todayKey,
} from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

import {
  compareSpending,
  formatSpendingComparison,
  type SpendingComparison,
  sumExpensesUntil,
} from "../comparison";

/**
 * Resumo do mês atual na Início (SPEC §6): entradas, saídas e saldo do mês
 * inteiro, com as mesmas consultas do extrato (os números batem com
 * `/extrato`), e a comparação dos gastos até hoje com o mesmo período do mês
 * anterior.
 */
export async function MonthSummary() {
  const user = await requireUser();
  const now = new Date();
  const today = todayKey(now);
  const previousRange = samePeriodLastMonth(today);

  const [monthTotals, previousTotals] = await Promise.all([
    listStatementDayTotals(user.id, {
      range: getPeriodRange("month", today),
      filters: EMPTY_FILTERS,
    }),
    listStatementDayTotals(user.id, {
      range: previousRange,
      filters: { ...EMPTY_FILTERS, type: "expense" },
    }),
  ]);

  const comparison = compareSpending(
    sumExpensesUntil(monthTotals, today),
    sumExpensesUntil(previousTotals, previousRange.endKey),
  );

  return (
    <StatementSummary
      title={formatPeriodLabel("month", today, now)}
      summary={summarizeTotals(monthTotals)}
    >
      {comparison && (
        <ComparisonLine
          comparison={comparison}
          text={formatSpendingComparison(
            comparison,
            formatShortDay(previousRange.endKey, now),
          )}
        />
      )}
    </StatementSummary>
  );
}

const COMPARISON_ICON = {
  less: { Icon: TrendingDown, className: "text-income" },
  more: { Icon: TrendingUp, className: "text-expense" },
  equal: { Icon: Equal, className: "text-muted-foreground" },
} as const;

/** Gasto menor fica verde; maior, vermelho. O percentual não é ocultado. */
function ComparisonLine({
  comparison,
  text,
}: {
  comparison: SpendingComparison;
  text: string;
}) {
  const { Icon, className } = COMPARISON_ICON[comparison.direction];
  return (
    <p className="flex items-center gap-1.5 border-t pt-3 text-xs text-muted-foreground">
      <Icon className={cn("size-4 shrink-0", className)} aria-hidden />
      <span>
        <span className="sr-only">Gastos: </span>
        {text}
      </span>
    </p>
  );
}
