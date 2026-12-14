import { z } from "zod";

import {
  AMOUNT_CENTS_MAX,
  DESCRIPTION_MAX_LENGTH,
} from "@/features/transactions/schemas";
import { isValidDateKey } from "@/lib/dates";
import { RECURRING_FREQUENCIES } from "@/lib/db/schema/recurring";
import {
  TRANSACTION_NATURES,
  TRANSACTION_TYPES,
} from "@/lib/db/schema/transactions";

/**
 * Formulário de regra recorrente (SPEC §4, §8). Roda no cliente, para dar
 * retorno na hora, e de novo na Server Action, que é quem vale. Mesmas regras
 * do lançamento manual: valor > 0, descrição opcional com categoria e
 * fixo/variável só nas saídas.
 */
export const recurringRuleInputSchema = z
  .object({
    type: z.enum(TRANSACTION_TYPES, { error: "Escolha saída ou entrada." }),
    amountCents: z
      .number({ error: "Informe o valor." })
      .int({ error: "Informe o valor." })
      .positive({ error: "Informe um valor maior que zero." })
      .max(AMOUNT_CENTS_MAX, { error: "Valor alto demais." }),
    description: z
      .string()
      .trim()
      .max(DESCRIPTION_MAX_LENGTH, {
        error: `A descrição pode ter no máximo ${DESCRIPTION_MAX_LENGTH} caracteres.`,
      }),
    categoryId: z.uuid({ error: "Categoria inválida." }).nullable(),
    nature: z.enum(TRANSACTION_NATURES).nullable(),
    frequency: z.enum(RECURRING_FREQUENCIES, {
      error: "Escolha a frequência.",
    }),
    startDate: z
      .string()
      .refine(isValidDateKey, { error: "Informe a data de início." }),
    /** Vazio = sem data de fim. */
    endDate: z
      .string()
      .refine((value) => value === "" || isValidDateKey(value), {
        error: "Informe uma data válida.",
      }),
  })
  .superRefine((value, ctx) => {
    if (value.type === "expense" && value.nature === null) {
      ctx.addIssue({
        code: "custom",
        path: ["nature"],
        message: "Escolha fixo ou variável.",
      });
    }
    if (value.description === "" && value.categoryId === null) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message: "Informe a descrição ou escolha uma categoria.",
      });
    }
    if (
      value.endDate !== "" &&
      isValidDateKey(value.startDate) &&
      value.endDate < value.startDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "A data de fim não pode ser antes do início.",
      });
    }
  })
  .transform((value) => ({
    ...value,
    nature: value.type === "expense" ? value.nature : null,
    endDate: value.endDate === "" ? null : value.endDate,
  }));

/** O que o formulário envia (antes do `transform`). */
export type RecurringRuleFormValues = z.input<typeof recurringRuleInputSchema>;

/** Dados validados e normalizados. */
export type RecurringRuleInput = z.output<typeof recurringRuleInputSchema>;

export type RecurringRuleField = keyof RecurringRuleFormValues;

export const recurringRuleIdSchema = z.uuid({ error: "Regra inválida." });

/** Primeira mensagem de erro de cada campo, para mostrar abaixo dele. */
export function getRecurringFieldErrors(
  error: z.ZodError,
): Partial<Record<RecurringRuleField, string>> {
  const { fieldErrors } = z.flattenError(error) as {
    fieldErrors: Partial<Record<RecurringRuleField, string[]>>;
  };
  const result: Partial<Record<RecurringRuleField, string>> = {};
  for (const [field, messages] of Object.entries(fieldErrors) as [
    RecurringRuleField,
    string[] | undefined,
  ][]) {
    if (messages?.[0]) result[field] = messages[0];
  }
  return result;
}
