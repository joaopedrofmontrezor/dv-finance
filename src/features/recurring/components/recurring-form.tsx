"use client";

import { Loader2, Pause, Play, X } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { DateInput } from "@/components/date-input";
import { MoneyInput } from "@/components/money-input";
import { SegmentedControl } from "@/components/segmented-control";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  CategoryOption,
  CategoryOptionsByType,
} from "@/features/categories/queries";
import { CategoryPicker } from "@/features/transactions/components/category-picker";
import { Field } from "@/features/transactions/components/transaction-form";
import { DESCRIPTION_MAX_LENGTH } from "@/features/transactions/schemas";
import { isValidDateKey } from "@/lib/dates";
import type { RecurringFrequency } from "@/lib/db/schema/recurring";
import type {
  TransactionNature,
  TransactionType,
} from "@/lib/db/schema/transactions";
import { cn } from "@/lib/utils";

import {
  createRecurringRule,
  type RecurringActionResult,
  setRecurringRuleActive,
  updateRecurringRule,
} from "../actions";
import {
  backfillConfirmMessage,
  dueOccurrences,
  needsBackfillConfirmation,
  scheduleHint,
} from "../occurrences";
import type { RecurringRuleItem } from "../queries";
import {
  getRecurringFieldErrors,
  type RecurringRuleField,
  type RecurringRuleFormValues,
  recurringRuleInputSchema,
} from "../schemas";
import { DeleteRecurringRuleButton } from "./delete-recurring-rule-button";

const TYPE_OPTIONS = [
  { value: "expense", label: "Saída", activeClassName: "text-expense" },
  { value: "income", label: "Entrada", activeClassName: "text-income" },
] as const;

const FREQUENCY_OPTIONS = [
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
  { value: "yearly", label: "Anual" },
] as const;

/** Recorrente é fixo por padrão (SPEC §3.3). */
const NATURE_OPTIONS = [
  { value: "fixed", label: "Fixo" },
  { value: "variable", label: "Variável" },
] as const;

const OFFLINE = "Sem conexão com o servidor. Tente de novo.";

type FieldErrors = Partial<Record<RecurringRuleField, string>>;

/**
 * Formulário de nova regra recorrente e de edição. Na edição, o fim do
 * formulário tem Pausar/Ativar e Excluir. Se salvar for criar mais de 3
 * lançamentos de uma vez (início no passado), pede confirmação antes.
 */
export function RecurringForm({
  rule,
  categories,
  today,
  onDone,
}: {
  /** Ausente = nova regra. */
  rule?: RecurringRuleItem;
  categories: CategoryOptionsByType;
  /** Hoje em São Paulo, `yyyy-mm-dd`. */
  today: string;
  onDone: () => void;
}) {
  const isEdit = rule !== undefined;
  const formId = useId();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [errorRound, setErrorRound] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  /** Pergunta do retroativo aberta, com os valores que serão salvos. */
  const [confirm, setConfirm] = useState<{
    message: string;
    values: RecurringRuleFormValues;
  } | null>(null);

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

  const [type, setType] = useState<TransactionType>(rule?.type ?? "expense");
  const [amountCents, setAmountCents] = useState(rule?.amountCents ?? 0);
  const [categoryId, setCategoryId] = useState<string | null>(
    rule?.categoryId ?? null,
  );
  // Descrição igual ao nome da categoria foi preenchida automaticamente:
  // começa vazia para continuar seguindo a categoria se ela mudar.
  const [description, setDescription] = useState(
    rule && rule.description !== rule.category?.name ? rule.description : "",
  );
  const [nature, setNature] = useState<TransactionNature>(
    rule?.nature ?? "fixed",
  );
  const [frequency, setFrequency] = useState<RecurringFrequency>(
    rule?.frequency ?? "monthly",
  );
  const [startDate, setStartDate] = useState(rule?.startDate ?? today);
  const [endDate, setEndDate] = useState(rule?.endDate ?? "");

  const options = categoryOptionsFor(type, categories, rule);
  const selectedCategory = options.find((c) => c.id === categoryId) ?? null;

  function clearError(field: RecurringRuleField) {
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    );
  }

  function handleTypeChange(next: TransactionType) {
    setType(next);
    if (selectedCategory) setCategoryId(null);
    clearError("categoryId");
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const values: RecurringRuleFormValues = {
      type,
      amountCents,
      description,
      categoryId,
      nature: type === "expense" ? nature : null,
      frequency,
      startDate,
      endDate,
    };

    const check = recurringRuleInputSchema.safeParse(values);
    if (!check.success) {
      showFieldErrors(getRecurringFieldErrors(check.error));
      return;
    }

    // Mesma conta da geração: o que será criado assim que a regra for salva.
    const dates = dueOccurrences(
      {
        ...check.data,
        active: rule?.active ?? true,
        lastGeneratedOn: rule?.lastGeneratedOn ?? null,
      },
      today,
    );
    if (needsBackfillConfirmation(dates)) {
      setConfirm({ message: backfillConfirmMessage(dates), values });
      return;
    }
    save(values);
  }

  function save(values: RecurringRuleFormValues) {
    startTransition(async () => {
      let result: RecurringActionResult;
      try {
        result = isEdit
          ? await updateRecurringRule(rule.id, values)
          : await createRecurringRule(values);
      } catch {
        toast.error(OFFLINE);
        return;
      }

      setConfirm(null);
      if (result.ok) {
        toast.success(isEdit ? "Regra atualizada." : "Regra salva.", {
          description: createdDescription(result.created),
        });
        onDone();
      } else if (result.fieldErrors) {
        showFieldErrors(result.fieldErrors);
      } else {
        toast.error(result.error);
      }
    });
  }

  function toggleActive() {
    if (!rule || pending) return;
    startTransition(async () => {
      let result: RecurringActionResult;
      try {
        result = await setRecurringRuleActive(rule.id, !rule.active);
      } catch {
        toast.error(OFFLINE);
        return;
      }
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(rule.active ? "Regra pausada." : "Regra ativada.", {
        description: rule.active
          ? "Nenhum lançamento novo é criado até você ativar de novo."
          : createdDescription(result.created),
      });
      onDone();
    });
  }

  const errorId = (field: RecurringRuleField) => `${formId}-${field}-error`;
  const describedBy = (field: RecurringRuleField) =>
    errors[field] ? errorId(field) : undefined;

  const hint = isValidDateKey(startDate)
    ? scheduleHint({ frequency, startDate })
    : undefined;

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
          {isEdit ? "Editar recorrente" : "Novo recorrente"}
        </SheetTitle>
        <SheetDescription className="sr-only">
          Valor, categoria, descrição e frequência do lançamento recorrente.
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
        {isEdit && !rule.active ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            Regra pausada: não cria lançamentos novos.
          </p>
        ) : null}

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
            placeholder={selectedCategory?.name ?? "Ex.: Aluguel"}
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={describedBy("description")}
            className="h-11"
          />
        </Field>

        <Field
          label="Frequência"
          error={errors.frequency}
          errorId={errorId("frequency")}
        >
          <SegmentedControl
            label="Frequência"
            options={FREQUENCY_OPTIONS}
            value={frequency}
            onChange={(next) => {
              setFrequency(next);
              clearError("frequency");
            }}
          />
        </Field>

        {/* Colunas com mínimo 0: a data do iOS nunca alarga a grade (#47). */}
        <div className="grid grid-cols-1 gap-5 min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] min-[360px]:gap-3">
          <Field
            label="Início"
            htmlFor={`${formId}-start`}
            error={errors.startDate}
            errorId={errorId("startDate")}
          >
            <DateInput
              id={`${formId}-start`}
              value={startDate}
              required
              onChange={(event) => {
                setStartDate(event.target.value);
                clearError("startDate");
                clearError("endDate");
              }}
              aria-invalid={errors.startDate ? true : undefined}
              aria-describedby={describedBy("startDate")}
            />
          </Field>

          <Field
            label="Fim"
            hint="Opcional"
            htmlFor={`${formId}-end`}
            error={errors.endDate}
            errorId={errorId("endDate")}
          >
            <DateInput
              id={`${formId}-end`}
              value={endDate}
              min={startDate || undefined}
              onChange={(event) => {
                setEndDate(event.target.value);
                clearError("endDate");
              }}
              aria-invalid={errors.endDate ? true : undefined}
              aria-describedby={describedBy("endDate")}
            />
            {endDate ? (
              <button
                type="button"
                onClick={() => {
                  setEndDate("");
                  clearError("endDate");
                }}
                className="-my-1 self-start rounded-md py-1 text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Sem data de fim
              </button>
            ) : null}
          </Field>
        </div>

        {hint ? (
          <p className="-mt-2 text-sm text-muted-foreground">{hint}</p>
        ) : null}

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

        {isEdit ? (
          <div className="mt-2 flex flex-col gap-1">
            <Button
              type="button"
              variant="ghost"
              disabled={pending}
              onClick={toggleActive}
              className="h-11"
            >
              {rule.active ? <Pause aria-hidden /> : <Play aria-hidden />}
              {rule.active ? "Pausar regra" : "Ativar regra"}
            </Button>
            <DeleteRecurringRuleButton
              ruleId={rule.id}
              disabled={pending}
              onDeleted={onDone}
            />
          </div>
        ) : null}
      </div>

      <AlertDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && !pending && setConfirm(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Criar lançamentos retroativos?</AlertDialogTitle>
            <AlertDialogDescription>{confirm?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending}
              onClick={(event) => {
                // Mantém o diálogo aberto até a resposta do servidor.
                event.preventDefault();
                if (confirm) save(confirm.values);
              }}
            >
              {pending ? "Salvando…" : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

/** "3 lançamentos criados." no toast; nada quando nenhum foi criado. */
function createdDescription(created: number): string | undefined {
  if (created === 0) return undefined;
  return created === 1
    ? "1 lançamento criado."
    : `${created} lançamentos criados.`;
}

/**
 * Categorias do tipo escolhido. Na edição, se a categoria atual da regra foi
 * arquivada, ela continua aparecendo (no fim) para não ser trocada sem querer.
 */
function categoryOptionsFor(
  type: TransactionType,
  categories: CategoryOptionsByType,
  rule: RecurringRuleItem | undefined,
): CategoryOption[] {
  const list = categories[type];
  const current = rule?.category;
  if (
    current &&
    current.type === type &&
    !list.some((category) => category.id === current.id)
  ) {
    return [...list, current];
  }
  return list;
}
