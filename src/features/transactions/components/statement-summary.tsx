import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { Money } from "@/components/money";

import type { StatementSummary as Summary } from "../statement";

/** Resumo do período (com os filtros aplicados): saldo, entradas e saídas. */
export function StatementSummary({ summary }: { summary: Summary }) {
  return (
    <section
      aria-label="Resumo do período"
      className="flex flex-col gap-3 rounded-xl border p-4"
    >
      <div className="flex flex-col gap-0.5">
        <span className="text-xs font-medium text-muted-foreground">Saldo</span>
        <Money
          cents={summary.balanceCents}
          type={balanceType(summary.balanceCents)}
          className="text-2xl font-semibold tracking-tight"
        />
      </div>

      <dl className="grid grid-cols-2 gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <ArrowUpRight className="size-3.5 text-income" aria-hidden />
            Entradas
          </dt>
          <dd className="truncate">
            <Money
              cents={summary.incomeCents}
              type="income"
              className="text-sm font-semibold"
            />
          </dd>
        </div>
        <div className="flex min-w-0 flex-col gap-0.5">
          <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <ArrowDownRight className="size-3.5 text-expense" aria-hidden />
            Saídas
          </dt>
          <dd className="truncate">
            <Money
              cents={-summary.expenseCents}
              type="expense"
              className="text-sm font-semibold"
            />
          </dd>
        </div>
      </dl>
    </section>
  );
}

/** Cor do saldo: verde se positivo, vermelho se negativo, neutro se zero. */
export function balanceType(cents: number) {
  if (cents > 0) return "income" as const;
  if (cents < 0) return "expense" as const;
  return undefined;
}
