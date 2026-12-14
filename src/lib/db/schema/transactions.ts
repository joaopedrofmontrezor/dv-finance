import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { categories } from "./categories";
import { TRANSACTION_NATURES, TRANSACTION_TYPES } from "./enums";
import { recurringRules } from "./recurring";

export {
  TRANSACTION_NATURES,
  TRANSACTION_TYPES,
  type TransactionNature,
  type TransactionType,
} from "./enums";

export const TRANSACTION_SOURCES = [
  "manual",
  "apple_pay",
  "recurring",
] as const;
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number];

/** Entradas e saídas de cada usuário (SPEC §4). */
export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type", { enum: TRANSACTION_TYPES }).notNull(),
    /** Sempre positivo, em centavos; o sentido vem do `type` (SPEC §3.1). */
    amountCents: integer("amount_cents").notNull(),
    description: text("description").notNull(),
    /** `null` = "A categorizar". */
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    /** Obrigatório nas saídas e sempre `null` nas entradas. */
    nature: text("nature", { enum: TRANSACTION_NATURES }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    source: text("source", { enum: TRANSACTION_SOURCES }).notNull(),
    /** Nome como veio do Apple Pay. */
    merchantRaw: text("merchant_raw"),
    /** Base da categorização automática (SPEC §5.3). */
    merchantNormalized: text("merchant_normalized"),
    /** Cartão usado no Apple Pay. */
    cardName: text("card_name"),
    /** Regra que gerou o lançamento; excluir a regra mantém o lançamento. */
    recurringRuleId: uuid("recurring_rule_id").references(
      () => recurringRules.id,
      { onDelete: "set null" },
    ),
    /** `"<rule_id>:<yyyy-mm-dd>"`: garante a idempotência dos recorrentes (SPEC §8). */
    recurrenceKey: text("recurrence_key").unique(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("transactions_user_occurred_at_idx").on(
      table.userId,
      table.occurredAt.desc(),
    ),
    index("transactions_user_merchant_occurred_at_idx").on(
      table.userId,
      table.merchantNormalized,
      table.occurredAt.desc(),
    ),
    index("transactions_user_category_idx").on(table.userId, table.categoryId),
    check(
      "transactions_type_check",
      sql`${table.type} in ('income', 'expense')`,
    ),
    check("transactions_amount_positive_check", sql`${table.amountCents} > 0`),
    check(
      "transactions_source_check",
      sql`${table.source} in ('manual', 'apple_pay', 'recurring')`,
    ),
    // Saída tem sempre fixo/variável; entrada nunca tem.
    check(
      "transactions_nature_check",
      sql`(${table.type} = 'expense' and ${table.nature} in ('fixed', 'variable')) or (${table.type} = 'income' and ${table.nature} is null)`,
    ),
    check(
      "transactions_description_trimmed_check",
      sql`${table.description} = btrim(${table.description}) and ${table.description} <> ''`,
    ),
  ],
);

export type Transaction = typeof transactions.$inferSelect;
