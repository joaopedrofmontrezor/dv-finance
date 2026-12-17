import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { todayKey } from "@/lib/dates";
import { requireUser } from "@/lib/session";

import { isBudgetAlert } from "../progress";
import { listBudgets } from "../queries";
import { BudgetSummary } from "./budget-summary";

export const BUDGETS_PATH = "/metas";

/**
 * "Metas em atenção" da Início (SPEC §6): metas do mês em atenção (≥ 80%) ou
 * estouradas, da mais gasta para a menos. Tocar leva a `/metas`. Some quando
 * nenhuma meta está nesses estados.
 */
export async function BudgetAlerts() {
  const user = await requireUser();
  const alerts = (await listBudgets(user.id, todayKey())).filter((budget) =>
    isBudgetAlert(budget.progress.status),
  );
  if (alerts.length === 0) return null;

  return (
    <section aria-labelledby="budget-alerts" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="budget-alerts" className="text-base font-semibold">
          Metas em atenção
        </h2>
        <Link
          href={BUDGETS_PATH}
          className="-mr-1 flex min-h-11 items-center gap-1 rounded-md pl-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          Ver metas
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>

      <ul className="-mx-2 flex flex-col">
        {alerts.map((budget) => (
          <li key={budget.id}>
            <Link
              href={BUDGETS_PATH}
              className="flex min-h-14 items-center gap-2 rounded-xl px-2 py-2 transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent"
            >
              <BudgetSummary budget={budget} />
              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
