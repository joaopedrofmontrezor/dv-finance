import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/lib/db";
import { type CategoryType, categories } from "@/lib/db/schema";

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
