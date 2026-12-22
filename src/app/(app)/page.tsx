import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { BudgetAlerts } from "@/features/budgets/components/budget-alerts";
import { MonthSummary } from "@/features/reports/components/month-summary";
import { TopCategories } from "@/features/reports/components/top-categories";
import { ShortcutStaleAlert } from "@/features/shortcut/components/shortcut-stale-alert";
import { RecentTransactions } from "@/features/transactions/components/recent-transactions";
import { UncategorizedCard } from "@/features/transactions/components/uncategorized-card";
import { STATEMENT_PATH } from "@/features/transactions/statement-params";

/**
 * Início (SPEC §6): visão rápida do mês atual. Cada seção carrega sozinha, e
 * todo valor em R$ passa pelo `<Money>`, que respeita o botão de olho.
 */
export default function Home() {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <Suspense fallback={<Loading />}>
        <MonthSummary />
      </Suspense>

      {/* Só aparece sem compra do Apple Pay há 7 dias; carregando, não ocupa espaço. */}
      <Suspense fallback={null}>
        <ShortcutStaleAlert />
      </Suspense>

      {/* Só aparece com lançamentos sem categoria; carregando, não ocupa espaço. */}
      <Suspense fallback={null}>
        <UncategorizedCard />
      </Suspense>

      {/* Só aparece com metas em atenção ou estouradas; carregando, não ocupa espaço. */}
      <Suspense fallback={null}>
        <BudgetAlerts />
      </Suspense>

      <section aria-labelledby="top-categories" className="flex flex-col gap-3">
        <h2 id="top-categories" className="text-base font-semibold">
          Top categorias
        </h2>
        <Suspense fallback={<Loading />}>
          <TopCategories />
        </Suspense>
      </section>

      <section
        aria-labelledby="recent-transactions"
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="recent-transactions" className="text-base font-semibold">
            Últimos lançamentos
          </h2>
          <Link
            href={STATEMENT_PATH}
            className="-mr-1 flex min-h-11 items-center gap-1 rounded-md pl-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            Ver extrato
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </div>
        <Suspense fallback={<Loading />}>
          <RecentTransactions />
        </Suspense>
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
