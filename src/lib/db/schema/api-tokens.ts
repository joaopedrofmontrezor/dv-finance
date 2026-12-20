import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";

/**
 * Tokens de API pessoais, usados pelo Atalho do iPhone (SPEC §4, §5, §9).
 * Só o hash SHA-256 é salvo; o token em si aparece uma única vez, na criação.
 * Revogar preenche `revoked_at` e mantém a linha.
 */
export const apiTokens = pgTable(
  "api_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Ex.: "Atalho iPhone". */
    name: text("name").notNull(),
    /** SHA-256 do token, em hex. */
    tokenHash: text("token_hash").notNull(),
    /** Começo do token (ex.: `dvf_AbC123`), só para identificar na lista. */
    prefix: text("prefix").notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("api_tokens_token_hash_uq").on(table.tokenHash),
    index("api_tokens_user_idx").on(table.userId),
    check(
      "api_tokens_name_trimmed_check",
      sql`${table.name} = btrim(${table.name}) and ${table.name} <> ''`,
    ),
  ],
);

export type ApiToken = typeof apiTokens.$inferSelect;

/**
 * Contagem do rate limit do Apple Pay, por token (SPEC §4, §5.2, #74). Uma
 * linha por token, numa janela fixa: a primeira chamada depois do fim da
 * janela abre outra e zera a contagem. No banco, para valer em todas as
 * instâncias da Vercel.
 */
export const apiTokenRateLimits = pgTable(
  "api_token_rate_limits",
  {
    tokenId: uuid("token_id")
      .primaryKey()
      .references(() => apiTokens.id, { onDelete: "cascade" }),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull(),
  },
  (table) => [
    check("api_token_rate_limits_count_check", sql`${table.count} > 0`),
  ],
);
