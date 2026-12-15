import { ArrowDownRight, ArrowUpRight, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/money";
import { balanceType } from "@/features/transactions/components/statement-summary";

type Row = {
  key: string;
  title: string;
  href: string;
  incomeCents: number;
  expenseCents: number;
  /** Saldo do mês ou saldo acumulado do dia; `null` = sem saldo a mostrar. */
  balanceCents: number | null;
};

/**
 * Valores do gráfico em lista, do mais recente para o mais antigo: é o que o
 * leitor de tela usa (o gráfico fica oculto para ele) e o jeito de conferir
 * com o extrato. Cada linha leva ao detalhe (mês no diário, dia no extrato).
 */
export function CashFlowList({
  title,
  balanceLabel,
  rows,
  emptyText,
}: {
  title: string;
  /** "Saldo" (mensal) ou "Saldo acumulado" (diário). */
  balanceLabel: string;
  rows: Row[];
  emptyText: string;
}) {
  return (
    <section
      aria-labelledby="cash-flow-list-title"
      className="flex flex-col gap-2"
    >
      <div className="flex items-baseline justify-between gap-2 pr-11">
        <h2 id="cash-flow-list-title" className="text-sm font-semibold">
          {title}
        </h2>
        {rows.length > 0 && (
          <span aria-hidden className="text-xs text-muted-foreground">
            {balanceLabel}
          </span>
        )}
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-xl border">
          {rows.map((row) => (
            <li key={row.key}>
              <Link
                href={row.href}
                className="flex items-center gap-3 px-4 py-3 transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-medium">
                      {row.title}
                    </span>
                    {row.balanceCents !== null && (
                      <span className="flex items-baseline gap-1 text-sm">
                        <span className="sr-only">{balanceLabel}:</span>
                        <Money
                          cents={row.balanceCents}
                          type={balanceType(row.balanceCents)}
                          className="font-semibold"
                        />
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <ArrowUpRight
                        className="size-3.5 text-income"
                        aria-hidden
                      />
                      <span className="sr-only">Entradas:</span>
                      <Money cents={row.incomeCents} />
                    </span>
                    <span className="flex items-center gap-1">
                      <ArrowDownRight
                        className="size-3.5 text-expense"
                        aria-hidden
                      />
                      <span className="sr-only">Saídas:</span>
                      <Money cents={row.expenseCents} />
                    </span>
                  </div>
                </div>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
