import type { CategoryType } from "@/lib/db/schema/categories";

export const CATEGORIES_PATH = "/ajustes/categorias";

/** Valor do `tipo` na URL, em pt-BR, como no extrato. */
const TYPE_PARAMS = {
  expense: "saida",
  income: "entrada",
} as const satisfies Record<CategoryType, string>;

/** Tipo da tela de categorias; ausente ou inválido cai em saídas. */
export function parseCategoryTypeParam(
  value: string | string[] | undefined,
): CategoryType {
  const first = Array.isArray(value) ? value[0] : value;
  return first === TYPE_PARAMS.income ? "income" : "expense";
}

/** Endereço da tela de categorias de um tipo (saídas é o padrão, sem query). */
export function categoriesHref(type: CategoryType): string {
  return type === "expense"
    ? CATEGORIES_PATH
    : `${CATEGORIES_PATH}?tipo=${TYPE_PARAMS[type]}`;
}
