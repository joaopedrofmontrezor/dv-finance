import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useId } from "react";

import { Money } from "@/components/money";

import type { StatementSummary as Summary } from "../statement";

/**
 * Resumo do período (com os filtros aplicados): saldo, entradas e saídas. Na
 * Início, ganha título (o mês) e, embaixo, a comparação dos gastos.
 */
export function StatementSummary({
  summary,
  title,
  children,
}: {
  summary: Summary;
  /** Título visível; sem ele, o card se chama "Resumo do período". */
  title?: string;
  children?: React.ReactNode;
}) {
  const titleId = useId();

  return (
    <section
      aria-label={title ? undefined : "Resumo do período"}
      aria-labelledby={title ? titleId : undefined}
      className="flex flex-col gap-3 rounded-xl border p-4"
    >
      {title && (
        <h2 id={titleId} className="text-base font-semibold">
          {title}
        </h2>
      )}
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

      {children}
    </section>
  );
}

/** Cor do saldo: verde se positivo, vermelho se negativo, neutro se zero. */
export function balanceType(cents: number) {
  if (cents > 0) return "income" as const;
  if (cents < 0) return "expense" as const;
  return undefined;
}
