import Link from "next/link";

import { Money } from "@/components/money";
import { buttonVariants } from "@/components/ui/button";
import { formatDayHeading } from "@/lib/dates";

import type { TransactionListItem } from "../queries";
import type { StatementDay } from "../statement";
import { balanceType } from "./statement-summary";
import { TransactionRow } from "./transaction-list";

/**
 * Lançamentos do extrato agrupados por dia ("Hoje", "Ontem", "qua, 10 de dez"),
 * com o saldo de cada dia. Tocar num item abre o drawer de edição.
 */
export function StatementList({
  days,
  now,
  moreHref,
  hasFilters,
}: {
  days: StatementDay<TransactionListItem>[];
  /** Momento da requisição, para "Hoje" e "Ontem". */
  now: Date;
  /** Endereço com mais um lote; `null` quando já está tudo na tela. */
  moreHref: string | null;
  hasFilters: boolean;
}) {
  if (days.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        {hasFilters
          ? "Nenhum lançamento encontrado com esses filtros."
          : "Nenhum lançamento neste período."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {days.map((day) => {
        const headingId = `day-${day.dateKey}`;
        return (
          <section
            key={day.dateKey}
            aria-labelledby={headingId}
            className="flex flex-col gap-1"
          >
            <div className="flex items-baseline justify-between gap-3 border-b pb-1.5">
              <h2
                id={headingId}
                className="text-sm font-semibold text-muted-foreground first-letter:uppercase"
              >
                {formatDayHeading(day.dateKey, now)}
              </h2>
              <span className="text-xs text-muted-foreground">
                <span className="sr-only">Saldo do dia: </span>
                <Money
                  cents={day.balanceCents}
                  type={balanceType(day.balanceCents)}
                  className="text-xs font-semibold"
                />
              </span>
            </div>

            <ul className="-mx-2 flex flex-col">
              {day.items.map((transaction) => (
                <li key={transaction.id}>
                  <TransactionRow transaction={transaction} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      {moreHref && (
        <Link
          href={moreHref}
          scroll={false}
          className={buttonVariants({
            variant: "outline",
            className: "h-11 w-full",
          })}
        >
          Carregar mais
        </Link>
      )}
    </div>
  );
}
