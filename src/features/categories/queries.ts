import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { type Category, type CategoryType, categories } from "@/lib/db/schema";

import { groupFilterOptions, splitArchived } from "./options";
import { sortCategories } from "./sort";

/**
 * Categorias do usuário para um tipo, na ordem de exibição (alfabética,
 * "Outros" no fim). Por padrão só as ativas; com `includeArchived`, também as
 * arquivadas (tela de gerenciar). O `userId` vem sempre da sessão.
 */
export async function listCategories(
  userId: string,
  type: CategoryType,
  { includeArchived = false }: { includeArchived?: boolean } = {},
) {
  const rows = await db
    .select()
    .from(categories)
    .where(
      and(
        eq(categories.userId, userId),
        eq(categories.type, type),
        includeArchived ? undefined : isNull(categories.archivedAt),
      ),
    );

  return sortCategories(rows);
}

/** Categoria como a tela de gerenciar precisa. */
export type ManagedCategory = Pick<
  Category,
  "id" | "name" | "type" | "icon" | "color"
> & { archived: boolean };

/**
 * Categorias de um tipo para a tela de gerenciar: ativas e arquivadas, cada
 * lista na ordem de exibição. O `userId` vem sempre da sessão.
 */
export async function listManagedCategories(
  userId: string,
  type: CategoryType,
): Promise<{ active: ManagedCategory[]; archived: ManagedCategory[] }> {
  const rows = await listCategories(userId, type, { includeArchived: true });
  const { active, archived } = splitArchived(rows);
  const toManaged = (category: Category): ManagedCategory => ({
    id: category.id,
    name: category.name,
    type: category.type,
    icon: category.icon,
    color: category.color,
    archived: category.archivedAt !== null,
  });
  return { active: active.map(toManaged), archived: archived.map(toManaged) };
}

/** Categoria como o formulário de lançamento precisa. */
export type CategoryOption = Pick<
  Category,
  "id" | "name" | "type" | "icon" | "color" | "key"
>;

export type CategoryOptionsByType = Record<CategoryType, CategoryOption[]>;

/** Opções do filtro do extrato: ativas por tipo e as arquivadas à parte. */
export type CategoryFilterOptions = CategoryOptionsByType & {
  archived: CategoryOption[];
};

const optionColumns = {
  id: categories.id,
  name: categories.name,
  type: categories.type,
  icon: categories.icon,
  color: categories.color,
  key: categories.key,
};

/**
 * Categorias ativas do usuário separadas por tipo, na ordem de exibição, numa
 * só consulta. O `userId` vem sempre da sessão.
 */
export async function listCategoryOptions(
  userId: string,
): Promise<CategoryOptionsByType> {
  const rows = await db
    .select(optionColumns)
    .from(categories)
    .where(and(eq(categories.userId, userId), isNull(categories.archivedAt)));

  const sorted = sortCategories(rows);
  return {
    expense: sorted.filter((category) => category.type === "expense"),
    income: sorted.filter((category) => category.type === "income"),
  };
}

/**
 * Todas as categorias do usuário para o filtro do extrato, inclusive as
 * arquivadas, numa só consulta. O `userId` vem sempre da sessão.
 */
export async function listCategoryFilterOptions(
  userId: string,
): Promise<CategoryFilterOptions> {
  const rows = await db
    .select({ ...optionColumns, archivedAt: categories.archivedAt })
    .from(categories)
    .where(eq(categories.userId, userId));

  const groups = groupFilterOptions(rows);
  // Sem `archivedAt`: o cliente só precisa saber em que grupo ela está.
  const strip = (list: typeof rows): CategoryOption[] =>
    list.map(({ id, name, type, icon, color, key }) => ({
      id,
      name,
      type,
      icon,
      color,
      key,
    }));
  return {
    expense: strip(groups.expense),
    income: strip(groups.income),
    archived: strip(groups.archived),
  };
}
