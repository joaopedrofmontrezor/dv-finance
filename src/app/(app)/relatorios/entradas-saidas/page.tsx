import type { Metadata } from "next";
import { Suspense } from "react";

import { PeriodNav } from "@/components/period-nav";
import {
  buildDailySeries,
  buildMonthlySeries,
  cashFlowHref,
  cashFlowLabel,
  cashFlowRange,
  cashFlowTodayHref,
  daysWithTransactions,
  parseCashFlowParams,
  shiftCashFlow,
} from "@/features/reports/cash-flow";
import { CashFlowChart } from "@/features/reports/components/cash-flow-chart";
import { CashFlowControls } from "@/features/reports/components/cash-flow-controls";
import { CashFlowList } from "@/features/reports/components/cash-flow-list";
import { dayStatementHref } from "@/features/reports/links";
import { listStatementDayTotals } from "@/features/transactions/queries";
import { EMPTY_FILTERS } from "@/features/transactions/statement-params";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Entradas x Saídas · Relatórios · DV Finance",
};

export default function IncomeExpensesReportPage({
  searchParams,
}: PageProps<"/relatorios/entradas-saidas">) {
  return (
    <Suspense fallback={<Loading />}>
      <IncomeExpenses searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Entradas x Saídas (SPEC §6). Usa a mesma consulta do extrato, sem filtros:
 * o total de cada mês (ou dia) é o mesmo do extrato naquele período.
 */
async function IncomeExpenses({
  searchParams,
}: Pick<PageProps<"/relatorios/entradas-saidas">, "searchParams">) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  const state = parseCashFlowParams(params, now);
  const totals = await listStatementDayTotals(user.id, {
    range: cashFlowRange(state),
    filters: EMPTY_FILTERS,
  });

  const isMonthly = state.mode === "monthly";

  return (
    <div className="flex flex-col gap-4">
      <CashFlowControls state={state} />
      <PeriodNav
        label={cashFlowLabel(state, now)}
        previousHref={cashFlowHref(shiftCashFlow(state, -1))}
        nextHref={cashFlowHref(shiftCashFlow(state, 1))}
        todayHref={cashFlowTodayHref(state, now)}
        previousLabel={isMonthly ? "Meses anteriores" : "Mês anterior"}
        nextLabel={isMonthly ? "Próximos meses" : "Próximo mês"}
      />
      {state.mode === "monthly" ? (
        <MonthlyReport points={buildMonthlySeries(totals, state, now)} />
      ) : (
        <DailyReport points={buildDailySeries(totals, state.monthKey, now)} />
      )}
    </div>
  );
}

function MonthlyReport({
  points,
}: {
  points: ReturnType<typeof buildMonthlySeries>;
}) {
  return (
    <>
      <CashFlowChart mode="monthly" points={points} />
      <CashFlowList
        title="Por mês"
        balanceLabel="Saldo"
        emptyText="Nenhum lançamento nestes meses."
        rows={points.toReversed().map((point) => ({
          key: point.monthKey,
          title: point.title,
          href: cashFlowHref({ mode: "daily", monthKey: point.monthKey }),
          incomeCents: point.incomeCents,
          expenseCents: point.expenseCents,
          balanceCents: point.balanceCents,
        }))}
      />
    </>
  );
}

function DailyReport({
  points,
}: {
  points: ReturnType<typeof buildDailySeries>;
}) {
  return (
    <>
      <CashFlowChart mode="daily" points={points} />
      <CashFlowList
        title="Dias com lançamentos"
        balanceLabel="Saldo acumulado"
        emptyText="Nenhum lançamento neste mês."
        rows={daysWithTransactions(points).map((point) => ({
          key: point.dateKey,
          title: point.title,
          href: dayStatementHref(point.dateKey),
          incomeCents: point.incomeCents,
          expenseCents: point.expenseCents,
          balanceCents: point.cumulativeCents,
        }))}
      />
    </>
  );
}

function Loading() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
