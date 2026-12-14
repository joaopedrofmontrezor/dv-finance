import type { Metadata } from "next";
import { Suspense } from "react";

import { listCategoryFilterOptions } from "@/features/categories/queries";
import { PeriodSelector } from "@/features/transactions/components/period-selector";
import { StatementFilters } from "@/features/transactions/components/statement-filters";
import { StatementList } from "@/features/transactions/components/statement-list";
import { StatementSummary } from "@/features/transactions/components/statement-summary";
import {
  listStatementDayTotals,
  listStatementTransactions,
} from "@/features/transactions/queries";
import { groupByDay, summarizeTotals } from "@/features/transactions/statement";
import {
  containsToday,
  countActiveFilters,
  parseStatementParams,
  STATEMENT_MAX_LIMIT,
  type StatementState,
  statementHref,
  withMoreItems,
  withToday,
} from "@/features/transactions/statement-params";
import { formatPeriodLabel, formatRangeLabel } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Extrato · DV Finance",
};

export default function StatementPage({ searchParams }: PageProps<"/extrato">) {
  return (
    <Suspense fallback={<StatementFallback />}>
      <Statement searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Extrato (SPEC §6): período, filtros e busca vêm da URL; o resumo e a lista
 * seguem os mesmos filtros.
 */
async function Statement({
  searchParams,
}: Pick<PageProps<"/extrato">, "searchParams">) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const now = new Date();
  const state = parseStatementParams(params, now);
  const query = { range: state.range, filters: state.filters };

  const [{ items, hasMore }, totals, categories] = await Promise.all([
    listStatementTransactions(user.id, query, state.limit),
    listStatementDayTotals(user.id, query),
    listCategoryFilterOptions(user.id),
  ]);

  const hasFilters =
    countActiveFilters(state.filters) > 0 || state.filters.search !== "";

  return (
    <div className="flex flex-col gap-4">
      <PeriodSelector
        state={state}
        label={periodLabel(state, now)}
        todayHref={
          containsToday(state, now)
            ? null
            : statementHref(withToday(state, now))
        }
      />
      <StatementFilters state={state} categories={categories} />
      <StatementSummary summary={summarizeTotals(totals)} />
      <StatementList
        days={groupByDay(items, totals)}
        now={now}
        moreHref={
          hasMore && state.limit < STATEMENT_MAX_LIMIT
            ? statementHref(withMoreItems(state))
            : null
        }
        hasFilters={hasFilters}
      />
    </div>
  );
}

function periodLabel(state: StatementState, now: Date) {
  return state.period === "custom"
    ? formatRangeLabel(state.range, now)
    : formatPeriodLabel(state.period, state.refKey, now);
}

function StatementFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
