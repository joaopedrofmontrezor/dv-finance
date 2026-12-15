import { z } from "zod";

import { isValidDateKey } from "@/lib/dates";
import {
  TRANSACTION_NATURES,
  TRANSACTION_TYPES,
} from "@/lib/db/schema/transactions";

export const DESCRIPTION_MAX_LENGTH = 100;
export const NOTES_MAX_LENGTH = 500;

/** Maior valor que cabe na coluna `amount_cents` (`integer` do Postgres). */
export const AMOUNT_CENTS_MAX = 2_147_483_647;

/**
 * Formulário de lançamento manual (SPEC §3, §6). Roda no cliente, para dar
 * retorno na hora, e de novo na Server Action, que é quem vale.
 *
 * - Valor > 0, sem teto (o limite de R$ 100.000,00 é só do Apple Pay).
 * - Descrição opcional quando há categoria: vazia, vira o nome da categoria.
 * - Fixo/variável obrigatório em saída e descartado em entrada.
 */
export const transactionInputSchema = z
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
    date: z
      .string()
      .refine(isValidDateKey, { error: "Informe uma data válida." }),
    nature: z.enum(TRANSACTION_NATURES).nullable(),
    notes: z
      .string()
      .trim()
      .max(NOTES_MAX_LENGTH, {
        error: `A observação pode ter no máximo ${NOTES_MAX_LENGTH} caracteres.`,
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
  })
  .transform((value) => ({
    ...value,
    nature: value.type === "expense" ? value.nature : null,
    notes: value.notes === "" ? null : value.notes,
  }));

/** O que o formulário envia (antes do `transform`). */
export type TransactionFormValues = z.input<typeof transactionInputSchema>;

/** Dados validados e normalizados. */
export type TransactionInput = z.output<typeof transactionInputSchema>;

export type TransactionField = keyof TransactionFormValues;

export const transactionIdSchema = z.uuid({ error: "Lançamento inválido." });

/** Categorizar em um toque (lista "A categorizar"): só o lançamento e a categoria. */
export const categorizeInputSchema = z.object({
  transactionId: transactionIdSchema,
  categoryId: z.uuid({ error: "Categoria inválida." }),
});

/** Primeira mensagem de erro de cada campo, para mostrar abaixo dele. */
export function getFieldErrors(
  error: z.ZodError<TransactionInput>,
): Partial<Record<TransactionField, string>> {
  const { fieldErrors } = z.flattenError(error);
  const result: Partial<Record<TransactionField, string>> = {};
  for (const [field, messages] of Object.entries(fieldErrors) as [
    TransactionField,
    string[] | undefined,
  ][]) {
    if (messages?.[0]) result[field] = messages[0];
  }
  return result;
}
