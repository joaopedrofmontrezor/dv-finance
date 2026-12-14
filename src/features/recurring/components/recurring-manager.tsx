"use client";

import { ChevronRight, Plus, Repeat2 } from "lucide-react";
import { useState } from "react";

import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { CategoryIcon } from "@/features/categories/components/category-icon";
import type { CategoryOptionsByType } from "@/features/categories/queries";
import { keyboardFrame } from "@/features/transactions/components/keyboard-frame";
import { useVisualViewport } from "@/features/transactions/components/use-visual-viewport";
import { cn } from "@/lib/utils";

import { ruleStatusLabel } from "../occurrences";
import type { RecurringRuleItem } from "../queries";
import { RecurringForm } from "./recurring-form";

/**
 * Ajustes → Recorrentes: lista das regras (ativas primeiro) e o drawer de
 * criar/editar. Tocar numa regra abre a edição, com Pausar e Excluir.
 */
export function RecurringManager({
  rules,
  categories,
  today,
}: {
  rules: RecurringRuleItem[];
  categories: CategoryOptionsByType;
  /** Hoje em São Paulo, `yyyy-mm-dd`. */
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRuleItem>();
  // Remonta o formulário a cada abertura, com os campos do zero.
  const [formKey, setFormKey] = useState(0);
  const viewport = useVisualViewport();

  function openForm(rule?: RecurringRuleItem) {
    setEditing(rule);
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
      <Button
        type="button"
        variant="outline"
        onClick={() => openForm()}
        className="h-11"
      >
        <Plus aria-hidden />
        Novo recorrente
      </Button>

      {rules.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum lançamento recorrente. Cadastre aluguel, salário e assinaturas
          para eles entrarem no extrato sozinhos.
        </p>
      ) : (
        <ul
          aria-label="Lançamentos recorrentes"
          className="-mx-2 flex flex-col"
        >
          {rules.map((rule) => (
            <li key={rule.id}>
              <RuleRow
                rule={rule}
                today={today}
                onOpen={() => openForm(rule)}
              />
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
          <RecurringForm
            key={formKey}
            rule={editing}
            categories={categories}
            today={today}
            onDone={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function RuleRow({
  rule,
  today,
  onOpen,
}: {
  rule: RecurringRuleItem;
  today: string;
  onOpen: () => void;
}) {
  const muted = !rule.active;

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Editar ${rule.description}`}
      className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {rule.category ? (
        <CategoryIcon
          icon={rule.category.icon}
          color={rule.category.color}
          className={cn(muted && "opacity-60")}
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground",
            muted && "opacity-60",
          )}
        >
          <Repeat2 className="size-1/2" />
        </span>
      )}

      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate", muted && "text-muted-foreground")}>
          {rule.description}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {ruleStatusLabel(rule, today)}
        </span>
      </span>

      <Money
        cents={rule.type === "expense" ? -rule.amountCents : rule.amountCents}
        type={muted ? undefined : rule.type}
        className={cn(
          "text-sm font-semibold",
          muted && "text-muted-foreground",
        )}
      />
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </button>
  );
}
