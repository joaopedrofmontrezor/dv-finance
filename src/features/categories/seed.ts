import { db } from "@/lib/db";
import { categories } from "@/lib/db/schema";

import { DEFAULT_CATEGORIES } from "./defaults";

/**
 * Cria as categorias padrão (SPEC §7) que o usuário ainda não tem. Idempotente:
 * o índice único `(user_id, key)` faz o `on conflict do nothing` pular as que
 * já existem, inclusive as arquivadas (que não são recriadas). Sem alvo no
 * `on conflict`, um nome já usado por outra categoria ativa também é pulado.
 *
 * Devolve quantas categorias foram inseridas (0 se o usuário já tinha todas).
 */
export async function ensureDefaultCategories(userId: string): Promise<number> {
  const inserted = await db
    .insert(categories)
    .values(DEFAULT_CATEGORIES.map((category) => ({ ...category, userId })))
    .onConflictDoNothing()
    .returning({ id: categories.id });

  return inserted.length;
}
