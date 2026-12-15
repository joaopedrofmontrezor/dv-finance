import type { Metadata } from "next";
import { Suspense } from "react";

import { PeriodNav } from "@/components/period-nav";
import {
  buildCalendarWeeks,
  calendarHref,
  expenseTotalsByDay,
  parseCalendarMonth,
} from "@/features/reports/calendar";
import { SpendingCalendar } from "@/features/reports/components/spending-calendar";
import {
  listStatementDayTotals,
  listStatementTransactions,
  type TransactionListItem,
} from "@/features/transactions/queries";
import {
  EMPTY_FILTERS,
  STATEMENT_MAX_LIMIT,
} from "@/features/transactions/statement-params";
import {
  addMonthsToKey,
  formatPeriodLabel,
  getPeriodRange,
  isDateKeyInRange,
  toDateKey,
  todayKey,
} from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Calendário · Relatórios · DV Finance",
};

export default function CalendarReportPage({
  searchParams,
}: PageProps<"/relatorios">) {
  return (
    <Suspense fallback={<Loading />}>
      <Calendar searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Calendário de gastos (SPEC §6). Usa as mesmas consultas do extrato, sem
 * filtros: o total de cada dia é o mesmo das "Saídas" do extrato naquele dia.
 * Os lançamentos do mês vêm junto, para o drawer do dia abrir na hora.
 */
async function Calendar({
  searchParams,
}: Pick<PageProps<"/relatorios">, "searchParams">) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  const today = todayKey(now);
  const monthKey = parseCalendarMonth(params, now);
  const range = getPeriodRange("month", monthKey);

  const [{ items }, totals] = await Promise.all([
    listStatementTransactions(
      user.id,
      { range, filters: EMPTY_FILTERS },
      STATEMENT_MAX_LIMIT,
    ),
    listStatementDayTotals(user.id, {
      range,
      filters: { ...EMPTY_FILTERS, type: "expense" },
    }),
  ]);

  const transactionsByDay: Record<string, TransactionListItem[]> = {};
  for (const item of items) {
    (transactionsByDay[toDateKey(item.occurredAt)] ??= []).push(item);
  }

  return (
    <div className="flex flex-col gap-4">
      <PeriodNav
        label={formatPeriodLabel("month", monthKey, now)}
        previousHref={calendarHref(addMonthsToKey(monthKey, -1))}
        nextHref={calendarHref(addMonthsToKey(monthKey, 1))}
        todayHref={isDateKeyInRange(today, range) ? null : calendarHref(today)}
        previousLabel="Mês anterior"
        nextLabel="Próximo mês"
      />
      <SpendingCalendar
        weeks={buildCalendarWeeks(monthKey, expenseTotalsByDay(totals), today)}
        transactionsByDay={transactionsByDay}
        now={now}
      />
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
