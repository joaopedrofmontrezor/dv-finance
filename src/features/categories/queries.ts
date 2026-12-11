import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { type Category, type CategoryType, categories } from "@/lib/db/schema";

import { sortCategories } from "./sort";

/**
 * Categorias ativas (não arquivadas) do usuário para um tipo, na ordem de
 * exibição (alfabética, "Outros" no fim). O `userId` vem sempre da sessão.
 */
export async function listCategories(userId: string, type: CategoryType) {
  const rows = await db
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.userId, userId),
        eq(categories.type, type),
        isNull(categories.archivedAt),
      ),
    );

  return sortCategories(rows);
}

/** Categoria como o formulário de lançamento precisa. */
export type CategoryOption = Pick<
  Category,
  "id" | "name" | "type" | "icon" | "color" | "key"
>;

export type CategoryOptionsByType = Record<CategoryType, CategoryOption[]>;

/**
 * Categorias ativas do usuário separadas por tipo, na ordem de exibição, numa
 * só consulta. O `userId` vem sempre da sessão.
 */
export async function listCategoryOptions(
  userId: string,
): Promise<CategoryOptionsByType> {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      type: categories.type,
      icon: categories.icon,
      color: categories.color,
      key: categories.key,
    })
    .from(categories)
    .where(and(eq(categories.userId, userId), isNull(categories.archivedAt)));

  const sorted = sortCategories(rows);
  return {
    expense: sorted.filter((category) => category.type === "expense"),
    income: sorted.filter((category) => category.type === "income"),
  };
}
