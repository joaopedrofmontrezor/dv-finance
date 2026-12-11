"use client";

import { Plus } from "lucide-react";

import { useTransactionDrawer } from "@/features/transactions/components/transaction-drawer";

/** Botão **+** da barra inferior: abre o drawer de novo lançamento. */
export function NewTransactionButton() {
  const { openCreate } = useTransactionDrawer();

  return (
    <button
      type="button"
      aria-label="Novo lançamento"
      aria-haspopup="dialog"
      onClick={openCreate}
      className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-[transform,background-color] outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95"
    >
      <Plus className="size-6" strokeWidth={2.5} aria-hidden />
    </button>
  );
}
