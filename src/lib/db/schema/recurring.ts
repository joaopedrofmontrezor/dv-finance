import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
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

export const RECURRING_FREQUENCIES = ["weekly", "monthly", "yearly"] as const;
export type RecurringFrequency = (typeof RECURRING_FREQUENCIES)[number];

/**
 * Regras de lançamentos que se repetem (SPEC §4, §8). Datas como texto
 * `yyyy-mm-dd`: são dias de calendário em São Paulo, sem horário.
 */
export const recurringRules = pgTable(
  "recurring_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type", { enum: TRANSACTION_TYPES }).notNull(),
    /** Sempre positivo, em centavos (SPEC §3.1). */
    amountCents: integer("amount_cents").notNull(),
    description: text("description").notNull(),
    /** `null` = os lançamentos vão para "A categorizar". */
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    /** Obrigatório nas saídas e sempre `null` nas entradas. */
    nature: text("nature", { enum: TRANSACTION_NATURES }),
    frequency: text("frequency", { enum: RECURRING_FREQUENCIES }).notNull(),
    /** Âncora: dia da semana, dia do mês ou dia/mês da repetição. */
    startDate: date("start_date", { mode: "string" }).notNull(),
    endDate: date("end_date", { mode: "string" }),
    /** Data da última ocorrência já gerada; a geração só olha para depois dela. */
    lastGeneratedOn: date("last_generated_on", { mode: "string" }),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("recurring_rules_user_idx").on(table.userId),
    check(
      "recurring_rules_type_check",
      sql`${table.type} in ('income', 'expense')`,
    ),
    check(
      "recurring_rules_amount_positive_check",
      sql`${table.amountCents} > 0`,
    ),
    check(
      "recurring_rules_nature_check",
      sql`(${table.type} = 'expense' and ${table.nature} in ('fixed', 'variable')) or (${table.type} = 'income' and ${table.nature} is null)`,
    ),
    check(
      "recurring_rules_description_trimmed_check",
      sql`${table.description} = btrim(${table.description}) and ${table.description} <> ''`,
    ),
    check(
      "recurring_rules_frequency_check",
      sql`${table.frequency} in ('weekly', 'monthly', 'yearly')`,
    ),
    check(
      "recurring_rules_end_after_start_check",
      sql`${table.endDate} is null or ${table.endDate} >= ${table.startDate}`,
    ),
  ],
);

export type RecurringRule = typeof recurringRules.$inferSelect;

/**
 * Último dia em que a geração dos recorrentes rodou para o usuário. Garante
 * que, ao abrir o app, ela rode no máximo uma vez por dia (SPEC §8).
 */
export const recurringRuns = pgTable("recurring_runs", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  ranOn: date("ran_on", { mode: "string" }).notNull(),
});
