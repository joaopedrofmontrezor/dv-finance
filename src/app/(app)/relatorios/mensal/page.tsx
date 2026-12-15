import type { Metadata } from "next";
import { Suspense } from "react";

import { PeriodNav } from "@/components/period-nav";
import {
  CategoryBreakdownList,
  TopIncreaseCard,
} from "@/features/reports/components/category-breakdown";
import { CategoryDonut } from "@/features/reports/components/category-donut";
import { NatureSplit } from "@/features/reports/components/nature-split";
import {
  buildMonthlyBreakdown,
  comparisonBaseLabel,
  monthlyComparisonRanges,
  monthlyReportHref,
  parseMonthlyReportMonth,
} from "@/features/reports/monthly";
import { listExpenseTotalsByCategory } from "@/features/reports/queries";
import { StatementSummary } from "@/features/transactions/components/statement-summary";
import { listStatementDayTotals } from "@/features/transactions/queries";
import { summarizeTotals } from "@/features/transactions/statement";
import { EMPTY_FILTERS } from "@/features/transactions/statement-params";
import { addMonthsToKey, formatPeriodLabel, todayKey } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Mensal · Relatórios · DV Finance",
};

export default function MonthlyReportPage({
  searchParams,
}: PageProps<"/relatorios/mensal">) {
  return (
    <Suspense fallback={<Loading />}>
      <MonthlyReport searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Relatório mensal por categoria (SPEC §6). Os totais saem da mesma consulta
 * do extrato (batem com `/extrato` no mês), e a soma das categorias é o total
 * de saídas. A variação compara com o mês anterior inteiro ou, no mês atual,
 * com o mesmo período do mês anterior.
 */
async function MonthlyReport({
  searchParams,
}: Pick<PageProps<"/relatorios/mensal">, "searchParams">) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  const monthKey = parseMonthlyReportMonth(params, now);
  const ranges = monthlyComparisonRanges(monthKey, now);

  const [dayTotals, currentTotals, previousTotals] = await Promise.all([
    listStatementDayTotals(user.id, {
      range: ranges.current,
      filters: EMPTY_FILTERS,
    }),
    listExpenseTotalsByCategory(user.id, ranges.current),
    listExpenseTotalsByCategory(user.id, ranges.previous),
  ]);

  const breakdown = buildMonthlyBreakdown(currentTotals, previousTotals);
  const today = todayKey(now);

  return (
    <div className="flex flex-col gap-4">
      <PeriodNav
        label={formatPeriodLabel("month", monthKey, now)}
        previousHref={monthlyReportHref(addMonthsToKey(monthKey, -1))}
        nextHref={monthlyReportHref(addMonthsToKey(monthKey, 1))}
        todayHref={ranges.isCurrentMonth ? null : monthlyReportHref(today)}
        previousLabel="Mês anterior"
        nextLabel="Próximo mês"
      />

      <StatementSummary summary={summarizeTotals(dayTotals)}>
        <NatureSplit split={breakdown.nature} />
      </StatementSummary>

      <section aria-labelledby="by-category" className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="by-category" className="text-base font-semibold">
            Gastos por categoria
          </h2>
          {breakdown.rows.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {comparisonBaseLabel(ranges, now)}
            </p>
          )}
        </div>

        {breakdown.rows.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nenhum gasto neste mês.
          </p>
        ) : (
          <>
            {breakdown.totalCents > 0 && (
              <CategoryDonut
                totalCents={breakdown.totalCents}
                slices={breakdown.rows
                  .filter((row) => row.totalCents > 0)
                  .map((row) => ({
                    key: row.key,
                    color: row.category?.color ?? "gray",
                    totalCents: row.totalCents,
                  }))}
              />
            )}
            {breakdown.topIncrease && (
              <TopIncreaseCard
                row={breakdown.topIncrease}
                monthKey={monthKey}
              />
            )}
            <CategoryBreakdownList
              rows={breakdown.rows}
              totalCents={breakdown.totalCents}
              monthKey={monthKey}
            />
          </>
        )}
      </section>
    </div>
  );
}

function Loading() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
