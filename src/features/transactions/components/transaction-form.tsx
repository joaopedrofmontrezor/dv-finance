"use client";

import { Loader2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { MoneyInput } from "@/components/money-input";
import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import type {
  CategoryOption,
  CategoryOptionsByType,
} from "@/features/categories/queries";
import { toDateKey, todayKey, yesterdayKey } from "@/lib/dates";
import type {
  TransactionNature,
  TransactionType,
} from "@/lib/db/schema/transactions";
import { cn } from "@/lib/utils";

import {
  createTransaction,
  type TransactionActionResult,
  updateTransaction,
} from "../actions";
import type { TransactionListItem } from "../queries";
import {
  DESCRIPTION_MAX_LENGTH,
  getFieldErrors,
  NOTES_MAX_LENGTH,
  type TransactionField,
  type TransactionFormValues,
  transactionInputSchema,
} from "../schemas";
import type { SimilarPrompt } from "../similar";
import { CategoryPicker } from "./category-picker";
import { DateField } from "./date-field";
import { DeleteTransactionButton } from "./delete-transaction-button";

const TYPE_OPTIONS = [
  { value: "expense", label: "Saída", activeClassName: "text-expense" },
  { value: "income", label: "Entrada", activeClassName: "text-income" },
] as const;

const NATURE_OPTIONS = [
  { value: "variable", label: "Variável" },
  { value: "fixed", label: "Fixo" },
] as const;

type FieldErrors = Partial<Record<TransactionField, string>>;

/**
 * Formulário de novo lançamento e de edição. A ordem dos campos segue o uso
 * no iPhone: valor (com foco) → categoria → descrição → data → fixo/variável →
 * observação. O **Salvar** fica no cabeçalho, sempre visível acima do teclado.
 */
export function TransactionForm({
  transaction,
  categories,
  amountInputRef,
  onDone,
}: {
  /** Ausente = novo lançamento. */
  transaction?: TransactionListItem;
  categories: CategoryOptionsByType;
  amountInputRef?: React.Ref<HTMLInputElement>;
  /** Fecha o drawer; depois de editar a categoria, pode trazer a pergunta de reaplicar. */
  onDone: (similar?: SimilarPrompt | null) => void;
}) {
  const isEdit = transaction !== undefined;
  const formId = useId();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  // Muda a cada envio com erro, para rolar até o primeiro campo destacado.
  const [errorRound, setErrorRound] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (errorRound === 0) return;
    formRef.current
      ?.querySelector("[data-field-error]")
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [errorRound]);

  /**
   * Erros de validação aparecem só nos campos: um toast no topo cobriria o
   * Salvar do cabeçalho.
   */
  function showFieldErrors(next: FieldErrors) {
    setErrors(next);
    setErrorRound((round) => round + 1);
  }
  const [dates] = useState(() => ({
    today: todayKey(),
    yesterday: yesterdayKey(),
  }));

  const [type, setType] = useState<TransactionType>(
    transaction?.type ?? "expense",
  );
  const [amountCents, setAmountCents] = useState(transaction?.amountCents ?? 0);
  const [categoryId, setCategoryId] = useState<string | null>(
    transaction?.categoryId ?? null,
  );
  // Descrição igual ao nome da categoria foi preenchida automaticamente:
  // começa vazia para continuar seguindo a categoria se ela mudar.
  const [description, setDescription] = useState(
    transaction && transaction.description !== transaction.category?.name
      ? transaction.description
      : "",
  );
  const [date, setDate] = useState(
    transaction ? toDateKey(transaction.occurredAt) : dates.today,
  );
  const [nature, setNature] = useState<TransactionNature>(
    transaction?.nature ?? "variable",
  );
  const [notes, setNotes] = useState(transaction?.notes ?? "");

  const options = categoryOptionsFor(type, categories, transaction);
  const selectedCategory = options.find((c) => c.id === categoryId) ?? null;

  function clearError(field: TransactionField) {
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    );
  }

  function handleTypeChange(next: TransactionType) {
    setType(next);
    // A categoria escolhida é do outro tipo: deixa de valer.
    if (selectedCategory) setCategoryId(null);
    clearError("categoryId");
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const values: TransactionFormValues = {
      type,
      amountCents,
      description,
      categoryId,
      date,
      nature: type === "expense" ? nature : null,
      notes,
    };

    const check = transactionInputSchema.safeParse(values);
    if (!check.success) {
      showFieldErrors(getFieldErrors(check.error));
      return;
    }

    startTransition(async () => {
      let result: TransactionActionResult;
      try {
        result = isEdit
          ? await updateTransaction(transaction.id, values)
          : await createTransaction(values);
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
        return;
      }

      if (result.ok) {
        toast.success(isEdit ? "Lançamento atualizado." : "Lançamento salvo.");
        onDone(result.similar);
      } else if (result.fieldErrors) {
        showFieldErrors(result.fieldErrors);
      } else {
        toast.error(result.error);
      }
    });
  }

  const errorId = (field: TransactionField) => `${formId}-${field}-error`;
  const describedBy = (field: TransactionField) =>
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
          {isEdit ? "Editar lançamento" : "Novo lançamento"}
        </SheetTitle>
        <SheetDescription className="sr-only">
          Valor, categoria, descrição, data e observação do lançamento.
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
        <SegmentedControl
          label="Tipo do lançamento"
          options={TYPE_OPTIONS}
          value={type}
          onChange={handleTypeChange}
        />

        <Field
          label="Valor"
          htmlFor={`${formId}-amount`}
          error={errors.amountCents}
          errorId={errorId("amountCents")}
        >
          <MoneyInput
            ref={amountInputRef}
            id={`${formId}-amount`}
            value={amountCents}
            onChange={(cents) => {
              setAmountCents(cents);
              clearError("amountCents");
            }}
            aria-invalid={errors.amountCents ? true : undefined}
            aria-describedby={describedBy("amountCents")}
            className={cn(
              "h-14 text-3xl font-semibold md:pointer-fine:text-3xl",
              type === "expense" ? "text-expense" : "text-income",
            )}
          />
        </Field>

        <Field
          label="Categoria"
          error={errors.categoryId}
          errorId={errorId("categoryId")}
        >
          <CategoryPicker
            categories={options}
            value={categoryId}
            onChange={(id) => {
              setCategoryId(id);
              clearError("categoryId");
              clearError("description");
            }}
            invalid={Boolean(errors.categoryId)}
            describedBy={describedBy("categoryId")}
          />
        </Field>

        <Field
          label="Descrição"
          hint={selectedCategory ? "Opcional" : undefined}
          htmlFor={`${formId}-description`}
          error={errors.description}
          errorId={errorId("description")}
        >
          <Input
            id={`${formId}-description`}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearError("description");
            }}
            maxLength={DESCRIPTION_MAX_LENGTH}
            placeholder={selectedCategory?.name ?? "Ex.: Padaria"}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={describedBy("description")}
            className="h-11"
          />
        </Field>

        <Field label="Data" error={errors.date} errorId={errorId("date")}>
          <DateField
            value={date}
            onChange={(next) => {
              setDate(next);
              clearError("date");
            }}
            today={dates.today}
            yesterday={dates.yesterday}
            invalid={Boolean(errors.date)}
            describedBy={describedBy("date")}
          />
        </Field>

        {type === "expense" ? (
          <Field
            label="Fixo ou variável"
            error={errors.nature}
            errorId={errorId("nature")}
          >
            <SegmentedControl
              label="Fixo ou variável"
              options={NATURE_OPTIONS}
              value={nature}
              onChange={(next) => {
                setNature(next);
                clearError("nature");
              }}
            />
          </Field>
        ) : null}

        <Field
          label="Observação"
          hint="Opcional"
          htmlFor={`${formId}-notes`}
          error={errors.notes}
          errorId={errorId("notes")}
        >
          <Textarea
            id={`${formId}-notes`}
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              clearError("notes");
            }}
            maxLength={NOTES_MAX_LENGTH}
            rows={2}
            aria-invalid={errors.notes ? true : undefined}
            aria-describedby={describedBy("notes")}
          />
        </Field>

        {isEdit ? (
          <DeleteTransactionButton
            transactionId={transaction.id}
            disabled={pending}
            onDeleted={() => onDone()}
          />
        ) : null}
      </div>
    </form>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  error,
  errorId,
  children,
}: {
  label: string;
  hint?: string;
  /** Sem `htmlFor`, o rótulo é só visual: o grupo tem o próprio `aria-label`. */
  htmlFor?: string;
  error?: string;
  errorId: string;
  children: React.ReactNode;
}) {
  const labelContent = (
    <>
      {label}
      {hint ? (
        <span className="font-normal text-muted-foreground"> · {hint}</span>
      ) : null}
    </>
  );

  return (
    <div className="flex flex-col gap-2">
      {htmlFor ? (
        <Label htmlFor={htmlFor}>{labelContent}</Label>
      ) : (
        <p aria-hidden className="text-sm leading-none font-medium">
          {labelContent}
        </p>
      )}
      {children}
      {error ? (
        <p id={errorId} data-field-error className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Categorias do tipo escolhido. Na edição, se a categoria atual do lançamento
 * foi arquivada, ela continua aparecendo (no fim) para não ser trocada sem
 * querer.
 */
function categoryOptionsFor(
  type: TransactionType,
  categories: CategoryOptionsByType,
  transaction: TransactionListItem | undefined,
): CategoryOption[] {
  const list = categories[type];
  const current = transaction?.category;
  if (
    current &&
    current.type === type &&
    !list.some((category) => category.id === current.id)
  ) {
    return [...list, current];
  }
  return list;
}
