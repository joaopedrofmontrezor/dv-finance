import { and, eq } from "drizzle-orm";

import { db } from "@/lib/db";
import { categories, recurringRules } from "@/lib/db/schema";

import { sortRecurringRules } from "./rules";

/** Regra como a tela de Recorrentes e o formulário precisam. */
export type RecurringRuleItem = Awaited<
  ReturnType<typeof listRecurringRules>
>[number];

/**
 * Regras do usuário: ativas primeiro, depois por descrição. A categoria vem
 * junto (só se for do mesmo usuário), mesmo arquivada. O `userId` vem sempre
 * da sessão.
 */
export async function listRecurringRules(userId: string) {
  const rows = await db
    .select({
      id: recurringRules.id,
      type: recurringRules.type,
      amountCents: recurringRules.amountCents,
      description: recurringRules.description,
      categoryId: recurringRules.categoryId,
      nature: recurringRules.nature,
      frequency: recurringRules.frequency,
      startDate: recurringRules.startDate,
      endDate: recurringRules.endDate,
      lastGeneratedOn: recurringRules.lastGeneratedOn,
      active: recurringRules.active,
      category: {
        id: categories.id,
        name: categories.name,
        type: categories.type,
        icon: categories.icon,
        color: categories.color,
        key: categories.key,
      },
    })
    .from(recurringRules)
    .leftJoin(
      categories,
      and(
        eq(categories.id, recurringRules.categoryId),
        eq(categories.userId, userId),
      ),
    )
    .where(eq(recurringRules.userId, userId));

  return sortRecurringRules(rows);
}
