"use client";

import { Loader2, Pencil, X } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import type { CategoryOptionsByType } from "@/features/categories/queries";

import { categorizeTransaction } from "../actions";
import type { TransactionListItem } from "../queries";
import { CategoryPicker } from "./category-picker";
import { useTransactionDrawer } from "./transaction-drawer";
import { TransactionRow } from "./transaction-list";

type Item = { transaction: TransactionListItem; dayLabel: string };

/**
 * Lista "A categorizar": tocar num lançamento abre a grade de categorias do
 * tipo dele, e um toque numa categoria já salva. Se houver outros sem
 * categoria no mesmo estabelecimento, pergunta se aplica a eles também.
 */
export function UncategorizedList({
  items,
  categories,
}: {
  items: Item[];
  categories: CategoryOptionsByType;
}) {
  const { openEdit, askApplyToSimilar } = useTransactionDrawer();
  const [selected, setSelected] = useState<Item | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function select(transaction: TransactionListItem) {
    const item = items.find((entry) => entry.transaction.id === transaction.id);
    if (!item) return;
    setSelected(item);
    setOpen(true);
  }

  function categorize(categoryId: string | null) {
    if (!selected || !categoryId || pending) return;
    const transactionId = selected.transaction.id;

    startTransition(async () => {
      try {
        const result = await categorizeTransaction({
          transactionId,
          categoryId,
        });
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(`Categorizado como ${result.categoryName}.`);
        setOpen(false);
        if (result.similar) askApplyToSimilar(result.similar);
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
      }
    });
  }

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        Nenhum lançamento a categorizar. Tudo em dia!
      </p>
    );
  }

  return (
    <>
      <ul className="-mx-2 flex flex-col">
        {items.map(({ transaction, dayLabel }) => (
          <li key={transaction.id}>
            <TransactionRow
              transaction={transaction}
              dayLabel={dayLabel}
              onSelect={select}
            />
          </li>
        ))}
      </ul>

      <Sheet open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
        >
          {selected && (
            <div className="flex min-h-0 flex-1 flex-col">
              <header className="flex shrink-0 items-start gap-2 border-b py-2 px-safe">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-1.5">
                  <SheetTitle className="text-base">
                    Escolher categoria
                  </SheetTitle>
                  <SheetDescription className="flex min-w-0 items-baseline gap-2">
                    <span className="truncate">
                      {selected.transaction.description} · {selected.dayLabel}
                    </span>
                    <Money
                      cents={selected.transaction.amountCents}
                      type={selected.transaction.type}
                      className="ml-auto text-sm font-semibold"
                    />
                  </SheetDescription>
                </div>
                <SheetClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={pending}
                    className="-mr-2 size-11 shrink-0 rounded-full"
                    aria-label="Fechar"
                  >
                    <X className="size-5" aria-hidden />
                  </Button>
                </SheetClose>
              </header>

              <div
                aria-busy={pending}
                className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pt-4 px-safe pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              >
                <div
                  className={pending ? "pointer-events-none opacity-60" : ""}
                >
                  <CategoryPicker
                    categories={categories[selected.transaction.type]}
                    value={null}
                    onChange={categorize}
                  />
                </div>
                {pending && (
                  <p
                    role="status"
                    className="flex items-center justify-center gap-2 text-sm text-muted-foreground"
                  >
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Salvando…
                  </p>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => {
                    setOpen(false);
                    openEdit(selected.transaction);
                  }}
                  className="h-11 self-center"
                >
                  <Pencil aria-hidden />
                  Editar lançamento
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
