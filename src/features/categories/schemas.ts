import { z } from "zod";

import { CATEGORY_TYPES } from "@/lib/db/schema/categories";

import { CATEGORY_COLOR_NAMES } from "./colors";
import { CATEGORY_ICON_NAMES } from "./icons";

export const CATEGORY_NAME_MAX_LENGTH = 40;

/**
 * Campos editáveis de uma categoria. Roda no cliente, para dar retorno na
 * hora, e de novo na Server Action, que é quem vale. O nome vai sem espaços
 * nas pontas (o banco também confere); nome repetido só o banco detecta.
 */
export const categoryInputSchema = z.object({
  name: z
    .string({ error: "Informe o nome." })
    .trim()
    .min(1, { error: "Informe o nome." })
    .max(CATEGORY_NAME_MAX_LENGTH, {
      error: `O nome pode ter no máximo ${CATEGORY_NAME_MAX_LENGTH} caracteres.`,
    }),
  icon: z.enum(CATEGORY_ICON_NAMES, { error: "Escolha um ícone da lista." }),
  color: z.enum(CATEGORY_COLOR_NAMES, { error: "Escolha uma cor da paleta." }),
});

/** Na criação também vai o tipo, que depois não muda. */
export const newCategoryInputSchema = categoryInputSchema.extend({
  type: z.enum(CATEGORY_TYPES, { error: "Escolha saída ou entrada." }),
});

/** O que o formulário envia. */
export type CategoryFormValues = z.input<typeof newCategoryInputSchema>;

export type CategoryInput = z.output<typeof categoryInputSchema>;
export type NewCategoryInput = z.output<typeof newCategoryInputSchema>;

export type CategoryField = keyof CategoryFormValues;

export const categoryIdSchema = z.uuid({ error: "Categoria inválida." });

/** Primeira mensagem de erro de cada campo, para mostrar abaixo dele. */
export function getCategoryFieldErrors(
  error: z.ZodError,
): Partial<Record<CategoryField, string>> {
  const { fieldErrors } = z.flattenError(error) as {
    fieldErrors: Partial<Record<CategoryField, string[]>>;
  };
  const result: Partial<Record<CategoryField, string>> = {};
  for (const [field, messages] of Object.entries(fieldErrors) as [
    CategoryField,
    string[] | undefined,
  ][]) {
    if (messages?.[0]) result[field] = messages[0];
  }
  return result;
}
