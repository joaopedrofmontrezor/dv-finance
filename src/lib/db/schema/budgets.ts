import { sql } from "drizzle-orm";
import {
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { categories } from "./categories";

/** Índice da meta única por categoria; a action traduz a violação dele. */
export const BUDGET_CATEGORY_UNIQUE = "budgets_user_category_uq";

/**
 * Metas de limite mensal de gasto por categoria de saída (SPEC §4, §6). Que a
 * categoria é de saída, do mesmo usuário e ativa, quem garante é a action.
 * Meta de categoria arquivada fica no banco, mas some da tela até a categoria
 * ser desarquivada.
 */
export const budgets = pgTable(
  "budgets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    /** Limite do mês, em centavos (SPEC §3.1). */
    limitCents: integer("limit_cents").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex(BUDGET_CATEGORY_UNIQUE).on(table.userId, table.categoryId),
    check("budgets_limit_positive_check", sql`${table.limitCents} > 0`),
  ],
);

export type Budget = typeof budgets.$inferSelect;
