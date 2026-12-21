import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/lib/db";
import { transactions } from "@/lib/db/schema";
import {
  insertCategory,
  insertTransaction,
  insertUser,
  waitForBlockedConnections,
} from "@/test/db/fixtures";

import type { ApplePayEntry } from "./apple-pay";
import { recordApplePayInDb } from "./apple-pay-store";

const noCategory = async () => null;

let userId: string;

beforeEach(async () => {
  userId = (await insertUser()).id;
});

function entry(overrides: Partial<ApplePayEntry> = {}): ApplePayEntry {
  return {
    userId,
    amountCents: 2590,
    description: "Padaria São José",
    merchantRaw: "Padaria São José",
    merchantNormalized: "padaria sao jose",
    cardName: "Cartão",
    occurredAt: new Date(),
    ...overrides,
  };
}

/** Volta o registro no tempo: a janela é contada pelo `created_at` no banco. */
async function age(id: string, interval: string) {
  await db
    .update(transactions)
    .set({ createdAt: sql`now() - ${interval}::interval` })
    .where(eq(transactions.id, id));
}

describe("recordApplePayInDb", () => {
  it("grava a compra com a categoria sugerida", async () => {
    const category = await insertCategory(userId);

    const result = await recordApplePayInDb(entry(), async () => category);

    expect(result.duplicate).toBe(false);
    expect(await db.select().from(transactions)).toEqual([
      expect.objectContaining({
        id: result.transaction.id,
        userId,
        type: "expense",
        nature: "variable",
        source: "apple_pay",
        amountCents: 2590,
        categoryId: category.id,
        merchantNormalized: "padaria sao jose",
      }),
    ]);
  });

  it("com duas chamadas ao mesmo tempo, a segunda espera e vira duplicada", async () => {
    let second!: ReturnType<typeof recordApplePayInDb>;
    const suggestSecond = vi.fn(noCategory);

    // A primeira está com a trava, antes do insert, quando a segunda chega.
    const first = await recordApplePayInDb(entry(), async () => {
      second = recordApplePayInDb(entry(), suggestSecond);
      await waitForBlockedConnections(1);
      return null;
    });

    expect(first.duplicate).toBe(false);
    expect(await second).toMatchObject({
      duplicate: true,
      transaction: { id: first.transaction.id },
    });
    expect(suggestSecond).not.toHaveBeenCalled();
    expect(await db.$count(transactions)).toBe(1);
  });

  it("com muitas chamadas ao mesmo tempo, registra uma só", async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () => recordApplePayInDb(entry(), noCategory)),
    );

    expect(results.filter((result) => !result.duplicate)).toHaveLength(1);
    expect(new Set(results.map((r) => r.transaction.id)).size).toBe(1);
    expect(await db.$count(transactions)).toBe(1);
  });

  it("não segura nem confunde compras diferentes ao mesmo tempo", async () => {
    const other = await insertUser("Outra pessoa");

    // Todas terminam enquanto a primeira ainda está com a trava dela.
    await recordApplePayInDb(entry(), async () => {
      const results = await Promise.all([
        recordApplePayInDb(entry({ amountCents: 2591 }), noCategory),
        recordApplePayInDb(entry({ merchantNormalized: "posto" }), noCategory),
        recordApplePayInDb(entry({ userId: other.id }), noCategory),
      ]);
      expect(results.map((result) => result.duplicate)).toEqual([
        false,
        false,
        false,
      ]);
      return null;
    });

    expect(await db.$count(transactions)).toBe(4);
  });

  it("dentro de 3 minutos é duplicada; depois, é outra compra", async () => {
    const first = await recordApplePayInDb(entry(), noCategory);

    await age(first.transaction.id, "2 minutes 50 seconds");
    expect(await recordApplePayInDb(entry(), noCategory)).toMatchObject({
      duplicate: true,
      transaction: { id: first.transaction.id },
    });

    await age(first.transaction.id, "3 minutes 10 seconds");
    expect((await recordApplePayInDb(entry(), noCategory)).duplicate).toBe(
      false,
    );
    expect(await db.$count(transactions)).toBe(2);
  });

  it("um lançamento manual igual não conta como duplicado", async () => {
    await insertTransaction(userId, {
      amountCents: 2590,
      merchantNormalized: "padaria sao jose",
    });

    const result = await recordApplePayInDb(entry(), noCategory);

    expect(result.duplicate).toBe(false);
  });

  it("se a sugestão falhar, nada é gravado e a trava é solta", async () => {
    await expect(
      recordApplePayInDb(entry(), async () => {
        throw new Error("falhou");
      }),
    ).rejects.toThrow("falhou");
    expect(await db.$count(transactions)).toBe(0);

    expect((await recordApplePayInDb(entry(), noCategory)).duplicate).toBe(
      false,
    );
  });
});
