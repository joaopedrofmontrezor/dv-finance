"use client";

import { ChevronRight, Loader2, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Money } from "@/components/money";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { CategoryIcon } from "@/features/categories/components/category-icon";
import type { CategoryOption } from "@/features/categories/queries";
import { categoryStatementHref } from "@/features/reports/links";
import { CategoryPicker } from "@/features/transactions/components/category-picker";
import { Field } from "@/features/transactions/components/transaction-form";

import {
  type BudgetActionResult,
  createBudget,
  updateBudget,
} from "../actions";
import type { BudgetItem } from "../queries";
import {
  budgetCreateSchema,
  type BudgetField,
  budgetUpdateSchema,
  getBudgetFieldErrors,
} from "../schemas";
import { DeleteBudgetButton } from "./delete-budget-button";

const OFFLINE = "Sem conexão com o servidor. Tente de novo.";

type FieldErrors = Partial<Record<BudgetField, string>>;

/**
 * Formulário de nova meta e de edição. Na criação, escolhe a categoria (só as
 * de saída que ainda não têm meta) e o limite; na edição, só o limite muda, e
 * o fim do formulário tem o link para o extrato e Excluir.
 */
export function BudgetForm({
  budget,
  categories,
  today,
  onDone,
}: {
  /** Ausente = nova meta. */
  budget?: BudgetItem;
  /** Categorias de saída sem meta, para a criação. */
  categories: CategoryOption[];
  /** Hoje em São Paulo, `yyyy-mm-dd`. */
  today: string;
  onDone: () => void;
}) {
  const isEdit = budget !== undefined;
  const formId = useId();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [errorRound, setErrorRound] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  const [categoryId, setCategoryId] = useState<string | null>(
    budget?.category.id ?? null,
  );
  const [limitCents, setLimitCents] = useState(
    budget?.progress.limitCents ?? 0,
  );

  useEffect(() => {
    if (errorRound === 0) return;
    formRef.current
      ?.querySelector("[data-field-error]")
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [errorRound]);

  function showFieldErrors(next: FieldErrors) {
    setErrors(next);
    setErrorRound((round) => round + 1);
  }

  function clearError(field: BudgetField) {
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const values = isEdit ? { limitCents } : { categoryId, limitCents };
    const check = (isEdit ? budgetUpdateSchema : budgetCreateSchema).safeParse(
      values,
    );
    if (!check.success) {
      showFieldErrors(getBudgetFieldErrors(check.error));
      return;
    }

    startTransition(async () => {
      let result: BudgetActionResult;
      try {
        result = isEdit
          ? await updateBudget(budget.id, values)
          : await createBudget(values);
      } catch {
        toast.error(OFFLINE);
        return;
      }

      if (result.ok) {
        toast.success(isEdit ? "Meta atualizada." : "Meta criada.");
        onDone();
      } else if (result.fieldErrors) {
        showFieldErrors(result.fieldErrors);
      } else {
        toast.error(result.error);
      }
    });
  }

  const errorId = (field: BudgetField) => `${formId}-${field}-error`;
  const describedBy = (field: BudgetField) =>
    errors[field] ? errorId(field) : undefined;

  return (
    <form
      ref={formRef}
      id={formId}
      onSubmit={handleSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b py-2 px-safe">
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

        <SheetTitle className="truncate text-base">
          {isEdit ? "Editar meta" : "Nova meta"}
        </SheetTitle>
        <SheetDescription className="sr-only">
          Categoria de saída e limite de gasto por mês.
        </SheetDescription>

        <Button
          type="submit"
          disabled={pending}
          className="-mr-1 h-10 min-w-20 rounded-full px-4"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-label="Salvando" />
          ) : (
            "Salvar"
          )}
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain pt-4 px-safe pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {isEdit ? (
          <div className="flex items-center gap-3">
            <CategoryIcon
              icon={budget.category.icon}
              color={budget.category.color}
            />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium">
                {budget.category.name}
              </span>
              <span className="text-sm text-muted-foreground">
                Gasto no mês: <Money cents={budget.progress.spentCents} />
              </span>
            </div>
          </div>
        ) : (
          <Field
            label="Categoria"
            error={errors.categoryId}
            errorId={errorId("categoryId")}
          >
            <CategoryPicker
              categories={categories}
              value={categoryId}
              onChange={(id) => {
                setCategoryId(id);
                clearError("categoryId");
              }}
              invalid={Boolean(errors.categoryId)}
              describedBy={describedBy("categoryId")}
            />
          </Field>
        )}

        <Field
          label="Limite por mês"
          htmlFor={`${formId}-limit`}
          error={errors.limitCents}
          errorId={errorId("limitCents")}
        >
          <MoneyInput
            id={`${formId}-limit`}
            value={limitCents}
            onChange={(cents) => {
              setLimitCents(cents);
              clearError("limitCents");
            }}
            aria-invalid={errors.limitCents ? true : undefined}
            aria-describedby={describedBy("limitCents")}
            className="h-14 text-3xl font-semibold md:pointer-fine:text-3xl"
          />
        </Field>

        {isEdit ? (
          <div className="mt-2 flex flex-col gap-1">
            <Button asChild variant="ghost" className="h-11">
              <Link href={categoryStatementHref(budget.category.id, today)}>
                Ver gastos do mês no extrato
                <ChevronRight aria-hidden />
              </Link>
            </Button>
            <DeleteBudgetButton
              budgetId={budget.id}
              categoryName={budget.category.name}
              disabled={pending}
              onDeleted={onDone}
            />
          </div>
        ) : null}
      </div>
    </form>
  );
}
