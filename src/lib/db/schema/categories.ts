import { sql } from "drizzle-orm";
import {
  check,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

export const CATEGORY_TYPES = ["income", "expense"] as const;
export type CategoryType = (typeof CATEGORY_TYPES)[number];

/** Índice do nome único entre as ativas; a action traduz a violação dele. */
export const CATEGORY_ACTIVE_NAME_UNIQUE =
  "categories_user_type_name_active_uq";

/** Categorias de entrada e saída de cada usuário (SPEC §4). */
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type", { enum: CATEGORY_TYPES }).notNull(),
    /** Nome do ícone lucide em kebab-case (ex.: `shopping-cart`). */
    icon: text("icon").notNull(),
    /** Token da paleta do app (ex.: `orange`), não um código de cor. */
    color: text("color").notNull(),
    /** Slug estável das categorias padrão (ex.: `food`); null nas criadas pelo usuário. */
    key: text("key"),
    /** Categorias usadas não são excluídas, são arquivadas. */
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // Nome único por usuário e tipo entre as ativas, ignorando maiúsculas.
    uniqueIndex(CATEGORY_ACTIVE_NAME_UNIQUE)
      .on(table.userId, table.type, sql`lower(${table.name})`)
      .where(sql`${table.archivedAt} is null`),
    // Base da idempotência do seed: cada categoria padrão existe uma vez por
    // usuário, mesmo arquivada (o seed não recria o que foi arquivado).
    uniqueIndex("categories_user_key_uq")
      .on(table.userId, table.key)
      .where(sql`${table.key} is not null`),
    check("categories_type_check", sql`${table.type} in ('income', 'expense')`),
    check(
      "categories_name_trimmed_check",
      sql`${table.name} = btrim(${table.name}) and ${table.name} <> ''`,
    ),
  ],
);

export type Category = typeof categories.$inferSelect;
