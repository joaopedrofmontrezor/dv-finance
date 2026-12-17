"use client";

import { ChevronRight, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import type { CategoryOption } from "@/features/categories/queries";
import { keyboardFrame } from "@/features/transactions/components/keyboard-frame";
import { useVisualViewport } from "@/features/transactions/components/use-visual-viewport";

import type { BudgetItem } from "../queries";
import { BudgetForm } from "./budget-form";
import { BudgetSummary } from "./budget-summary";

/**
 * Tela de Metas: lista das metas do mês (maior % gasto primeiro) e o drawer
 * de criar/editar. Tocar numa meta abre a edição, com Excluir.
 */
export function BudgetManager({
  budgets,
  availableCategories,
  today,
}: {
  budgets: BudgetItem[];
  /** Categorias de saída ativas que ainda não têm meta. */
  availableCategories: CategoryOption[];
  /** Hoje em São Paulo, `yyyy-mm-dd`. */
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<BudgetItem>();
  // Remonta o formulário a cada abertura, com os campos do zero.
  const [formKey, setFormKey] = useState(0);
  const viewport = useVisualViewport();

  function openForm(budget?: BudgetItem) {
    setEditing(budget);
    setFormKey((key) => key + 1);
    setOpen(true);
  }

  // Igual ao drawer de lançamento: com o teclado aberto, o drawer fica preso
  // ao topo da área visível, e o cabeçalho com o Salvar nunca some.
  const frame = viewport ? keyboardFrame(viewport) : null;
  const viewportStyle: React.CSSProperties | undefined = frame
    ? {
        top: frame.top,
        bottom: "auto",
        height: frame.height,
        maxHeight: frame.height,
      }
    : undefined;

  return (
    <div className="flex flex-col gap-5">
      {availableCategories.length > 0 ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => openForm()}
          className="h-11"
        >
          <Plus aria-hidden />
          Nova meta
        </Button>
      ) : budgets.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          Todas as categorias de saída já têm meta.
        </p>
      ) : null}

      {budgets.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {availableCategories.length > 0
            ? "Nenhuma meta. Defina um limite de gasto por mês para uma categoria e acompanhe quanto ainda pode gastar."
            : "Nenhuma categoria de saída ativa. Crie uma em Ajustes → Categorias para definir uma meta."}
        </p>
      ) : (
        <ul aria-label="Metas do mês" className="-mx-2 flex flex-col">
          {budgets.map((budget) => (
            <li key={budget.id}>
              <button
                type="button"
                onClick={() => openForm(budget)}
                aria-label={`Editar meta de ${budget.category.name}`}
                className="flex min-h-14 w-full min-w-0 items-center gap-2 rounded-xl px-2 py-3 text-left transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <BudgetSummary budget={budget} detailed />
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={viewportStyle}
          // Sem foco automático: o teclado só abre quando o usuário toca num campo.
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
        >
          <BudgetForm
            key={formKey}
            budget={editing}
            categories={availableCategories}
            today={today}
            onDone={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
