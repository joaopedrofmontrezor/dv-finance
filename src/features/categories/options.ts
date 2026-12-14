import type { CategoryType } from "@/lib/db/schema/categories";

import { sortCategories } from "./sort";

type Groupable = {
  type: CategoryType;
  name: string;
  key: string | null;
  archivedAt: Date | null;
};

/** Ativas e arquivadas, cada lista na ordem de exibição. */
export function splitArchived<T extends Groupable>(
  list: readonly T[],
): { active: T[]; archived: T[] } {
  const sorted = sortCategories(list);
  return {
    active: sorted.filter((category) => category.archivedAt === null),
    archived: sorted.filter((category) => category.archivedAt !== null),
  };
}

/**
 * Opções do filtro de categoria do extrato: as ativas por tipo e, à parte, as
 * arquivadas (de qualquer tipo), para achar lançamentos antigos delas.
 */
export function groupFilterOptions<T extends Groupable>(
  list: readonly T[],
): Record<CategoryType, T[]> & { archived: T[] } {
  const { active, archived } = splitArchived(list);
  return {
    expense: active.filter((category) => category.type === "expense"),
    income: active.filter((category) => category.type === "income"),
    archived,
  };
}
