import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";
import { vi } from "vitest";

import { db } from "@/lib/db";
import {
  apiTokens,
  budgets,
  categories,
  passkey,
  recurringRules,
  transactions,
  user,
} from "@/lib/db/schema";

/** Dados mínimos válidos, gravados direto no banco; o teste só diz o que importa. */

type Overrides<T extends { $inferInsert: unknown }> = Partial<
  T["$inferInsert"]
>;

export async function insertUser(name = "Pessoa") {
  const id = randomUUID();
  const [row] = await db
    .insert(user)
    .values({ id, name, email: `${id}@example.com` })
    .returning();
  return row;
}

export async function insertCategory(
  userId: string,
  overrides: Overrides<typeof categories> = {},
) {
  const [row] = await db
    .insert(categories)
    .values({
      userId,
      name: "Alimentação",
      type: "expense",
      icon: "utensils",
      color: "orange",
      ...overrides,
    })
    .returning();
  return row;
}

export async function insertTransaction(
  userId: string,
  overrides: Overrides<typeof transactions> = {},
) {
  const [row] = await db
    .insert(transactions)
    .values({
      userId,
      type: "expense",
      nature: "variable",
      source: "manual",
      amountCents: 1000,
      description: "Compra",
      occurredAt: new Date("2026-03-10T15:00:00Z"),
      ...overrides,
    })
    .returning();
  return row;
}

export async function insertRule(
  userId: string,
  overrides: Overrides<typeof recurringRules> = {},
) {
  const [row] = await db
    .insert(recurringRules)
    .values({
      userId,
      type: "expense",
      nature: "fixed",
      amountCents: 5000,
      description: "Assinatura",
      frequency: "monthly",
      startDate: "2026-01-10",
      ...overrides,
    })
    .returning();
  return row;
}

export async function insertBudget(
  userId: string,
  categoryId: string,
  limitCents = 10_000,
) {
  const [row] = await db
    .insert(budgets)
    .values({ userId, categoryId, limitCents })
    .returning();
  return row;
}

export async function insertApiToken(
  userId: string,
  overrides: Overrides<typeof apiTokens> = {},
) {
  const [row] = await db
    .insert(apiTokens)
    .values({
      userId,
      name: "Atalho iPhone",
      tokenHash: randomUUID(),
      prefix: "dvf_AbC123",
      ...overrides,
    })
    .returning();
  return row;
}

export async function insertPasskey(
  userId: string,
  overrides: Overrides<typeof passkey> = {},
) {
  const [row] = await db
    .insert(passkey)
    .values({
      id: randomUUID(),
      userId,
      name: "iPhone",
      publicKey: "chave-publica-de-teste",
      credentialID: randomUUID(),
      counter: 0,
      deviceType: "multiDevice",
      backedUp: true,
      transports: "internal,hybrid",
      createdAt: new Date("2026-03-10T15:00:00Z"),
      ...overrides,
    })
    .returning();
  return row;
}

/**
 * Espera até `count` conexões estarem paradas numa trava do Postgres. Torna os
 * testes de concorrência determinísticos: em vez de torcer para duas chamadas
 * se cruzarem, o teste só segue quando a segunda está mesmo esperando.
 */
export async function waitForBlockedConnections(count: number) {
  await vi.waitFor(
    async () => {
      const { rows } = await db.execute<{ blocked: number }>(
        sql`select count(*)::int as blocked from pg_stat_activity
            where datname = current_database() and wait_event_type = 'Lock'`,
      );
      if (rows[0].blocked < count) {
        throw new Error(
          `Esperava ${count} conexão(ões) na trava; há ${rows[0].blocked}.`,
        );
      }
    },
    { timeout: 3000, interval: 20 },
  );
}
