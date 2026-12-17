import { z } from "zod";

import { AMOUNT_CENTS_MAX } from "@/features/transactions/schemas";

/**
 * Formulário de meta (SPEC §4, §6). Roda no cliente, para dar retorno na
 * hora, e de novo na Server Action, que é quem vale.
 */
const limitCentsSchema = z
  .number({ error: "Informe o limite." })
  .int({ error: "Informe o limite." })
  .positive({ error: "Informe um limite maior que zero." })
  .max(AMOUNT_CENTS_MAX, { error: "Limite alto demais." });

/** Nova meta: categoria de saída e limite mensal. */
export const budgetCreateSchema = z.object({
  categoryId: z.uuid({ error: "Escolha uma categoria." }),
  limitCents: limitCentsSchema,
});

/** Edição: só o limite muda; a categoria fica (decisão da #23). */
export const budgetUpdateSchema = z.object({
  limitCents: limitCentsSchema,
});

export type BudgetCreateInput = z.infer<typeof budgetCreateSchema>;
export type BudgetUpdateInput = z.infer<typeof budgetUpdateSchema>;
export type BudgetField = keyof BudgetCreateInput;

export const budgetIdSchema = z.uuid({ error: "Meta inválida." });

/** Primeira mensagem de erro de cada campo, para mostrar abaixo dele. */
export function getBudgetFieldErrors(
  error: z.ZodError,
): Partial<Record<BudgetField, string>> {
  const { fieldErrors } = z.flattenError(error) as {
    fieldErrors: Partial<Record<BudgetField, string[]>>;
  };
  const result: Partial<Record<BudgetField, string>> = {};
  for (const [field, messages] of Object.entries(fieldErrors) as [
    BudgetField,
    string[] | undefined,
  ][]) {
    if (messages?.[0]) result[field] = messages[0];
  }
  return result;
}
