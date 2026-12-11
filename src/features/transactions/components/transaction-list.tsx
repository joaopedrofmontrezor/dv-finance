"use client";

import { CircleHelp } from "lucide-react";

import { Money } from "@/components/money";
import { CategoryIcon } from "@/features/categories/components/category-icon";
import { categoryColorClasses } from "@/features/categories/colors";
import { cn } from "@/lib/utils";

import type { TransactionListItem } from "../queries";
import { useTransactionDrawer } from "./transaction-drawer";

/** Lista de lançamentos; tocar num item abre o drawer de edição. */
export function TransactionList({
  items,
}: {
  /** `dayLabel` vem pronto do servidor ("Hoje", "Ontem", "5 de dez"). */
  items: { transaction: TransactionListItem; dayLabel: string }[];
}) {
  const { openEdit } = useTransactionDrawer();

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        Nenhum lançamento ainda. Toque no <strong>+</strong> para registrar o
        primeiro.
      </p>
    );
  }

  return (
    <ul className="-mx-2 flex flex-col">
      {items.map(({ transaction, dayLabel }) => (
        <li key={transaction.id}>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => openEdit(transaction)}
            className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent"
          >
            {transaction.category ? (
              <CategoryIcon
                icon={transaction.category.icon}
                color={transaction.category.color}
              />
            ) : (
              <span
                aria-hidden
                className={cn(
                  "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
                  categoryColorClasses("gray"),
                )}
              >
                <CircleHelp className="size-1/2" />
              </span>
            )}

            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-medium">
                {transaction.description}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {subtitle(transaction, dayLabel)}
              </span>
            </span>

            <Money
              cents={
                transaction.type === "expense"
                  ? -transaction.amountCents
                  : transaction.amountCents
              }
              type={transaction.type}
              className="text-sm font-semibold"
            />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Categoria e dia; a categoria some quando já é a própria descrição. */
function subtitle(transaction: TransactionListItem, dayLabel: string) {
  const category = transaction.category?.name ?? "A categorizar";
  return category === transaction.description
    ? dayLabel
    : `${category} · ${dayLabel}`;
}
