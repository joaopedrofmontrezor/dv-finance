"use client";

import { ChevronRight, X } from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { TransactionRow } from "@/features/transactions/components/transaction-list";
import type { TransactionListItem } from "@/features/transactions/queries";
import { formatDayHeading } from "@/lib/dates";

import type { CalendarDay } from "../calendar";
import { dayStatementHref } from "../links";

/**
 * Drawer de um dia do calendário: o total de gastos no cabeçalho e todos os
 * lançamentos do dia, entradas inclusive. Tocar num lançamento abre o drawer de
 * edição por cima deste.
 */
export function DayTransactionsSheet({
  open,
  onOpenChange,
  day,
  transactions,
  now,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  day: CalendarDay | null;
  transactions: TransactionListItem[];
  now: Date;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        // Sem foco automático no "Fechar": o anel de foco apareceria sem o
        // usuário ter usado o teclado.
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="mx-auto max-h-[calc(85dvh-env(safe-area-inset-top))] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
      >
        {day && (
          <div className="flex min-h-0 flex-1 flex-col">
            <header className="grid shrink-0 grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 border-b py-2 px-safe">
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="-ml-2 size-11 rounded-full"
                  aria-label="Fechar"
                >
                  <X className="size-5" aria-hidden />
                </Button>
              </SheetClose>
              <SheetTitle className="truncate text-center text-base first-letter:uppercase">
                {formatDayHeading(day.dateKey, now)}
              </SheetTitle>
            </header>

            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain pt-3 px-safe pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <SheetDescription asChild>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium text-muted-foreground">
                    Gastos do dia
                  </span>
                  <Money
                    // Sem gasto, 0 (e não -0, que o Intl mostraria com sinal).
                    cents={day.expenseCents > 0 ? -day.expenseCents : 0}
                    type={day.expenseCents > 0 ? "expense" : undefined}
                    className="text-base font-semibold"
                  />
                </div>
              </SheetDescription>

              {transactions.length === 0 ? (
                <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Nenhum lançamento neste dia.
                </p>
              ) : (
                <ul className="-mx-2 flex flex-col">
                  {transactions.map((transaction) => (
                    <li key={transaction.id}>
                      <TransactionRow transaction={transaction} />
                    </li>
                  ))}
                </ul>
              )}

              <Link
                href={dayStatementHref(day.dateKey)}
                className="-mx-2 flex min-h-11 items-center justify-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Ver no extrato
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
