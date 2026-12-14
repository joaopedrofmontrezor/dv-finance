import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { listCategoryOptions } from "@/features/categories/queries";
import { RecurringManager } from "@/features/recurring/components/recurring-manager";
import { listRecurringRules } from "@/features/recurring/queries";
import { todayKey } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Recorrentes · DV Finance",
};

export default function RecurringPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link
          href="/ajustes"
          className="-ml-1 flex min-h-11 items-center gap-1 self-start rounded-md pr-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Ajustes
        </Link>
        <h2 className="text-xl font-semibold tracking-tight">Recorrentes</h2>
      </div>

      <Suspense fallback={<RecurringFallback />}>
        <Recurring />
      </Suspense>
    </div>
  );
}

/** Ajustes → Recorrentes: regras do usuário da sessão. */
async function Recurring() {
  const user = await requireUser();
  const [rules, categories] = await Promise.all([
    listRecurringRules(user.id),
    listCategoryOptions(user.id),
  ]);

  return (
    <RecurringManager
      rules={rules}
      categories={categories}
      today={todayKey()}
    />
  );
}

function RecurringFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
