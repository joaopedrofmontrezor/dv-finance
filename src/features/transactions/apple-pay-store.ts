import { and, desc, eq, gte, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";

import type { RecordApplePay } from "./apple-pay";

/** Janela da duplicidade, contada pelo `created_at` (SPEC §5.2). */
const DUPLICATE_WINDOW = sql`interval '3 minutes'`;

/**
 * Grava uma compra do Apple Pay numa transação (SPEC §5.2).
 *
 * A trava (`pg_advisory_xact_lock`) é por usuário + estabelecimento + valor:
 * se o Atalho disparar duas vezes ao mesmo tempo, a segunda chamada espera a
 * primeira terminar e então encontra o lançamento dela na checagem. A trava
 * some sozinha no fim da transação.
 */
export const recordApplePayInDb: RecordApplePay = (entry, suggest) =>
  db.transaction(async (tx) => {
    const lockKey = `apple_pay:${entry.userId}:${entry.merchantNormalized}:${entry.amountCents}`;
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
    );

    const [existing] = await tx
      .select({
        id: transactions.id,
        amountCents: transactions.amountCents,
        description: transactions.description,
        occurredAt: transactions.occurredAt,
        categoryId: categories.id,
        categoryName: categories.name,
      })
      .from(transactions)
      .leftJoin(
        categories,
        and(
          eq(categories.id, transactions.categoryId),
          eq(categories.userId, entry.userId),
        ),
      )
      .where(
        and(
          eq(transactions.userId, entry.userId),
          eq(transactions.source, "apple_pay"),
          eq(transactions.merchantNormalized, entry.merchantNormalized),
          eq(transactions.amountCents, entry.amountCents),
          // `now()` é o início da transação; o `created_at` do insert também.
          gte(transactions.createdAt, sql`now() - ${DUPLICATE_WINDOW}`),
        ),
      )
      .orderBy(desc(transactions.createdAt))
      .limit(1);

    if (existing) {
      return {
        duplicate: true,
        transaction: {
          id: existing.id,
          amountCents: existing.amountCents,
          description: existing.description,
          occurredAt: existing.occurredAt,
          category:
            existing.categoryId && existing.categoryName
              ? { id: existing.categoryId, name: existing.categoryName }
              : null,
        },
      };
    }

    const category = await suggest();

    const [inserted] = await tx
      .insert(transactions)
      .values({
        userId: entry.userId,
        type: "expense",
        nature: "variable",
        source: "apple_pay",
        amountCents: entry.amountCents,
        description: entry.description,
        categoryId: category?.id ?? null,
        occurredAt: entry.occurredAt,
        merchantRaw: entry.merchantRaw,
        merchantNormalized: entry.merchantNormalized,
        cardName: entry.cardName,
      })
      .returning({
        id: transactions.id,
        amountCents: transactions.amountCents,
        description: transactions.description,
        occurredAt: transactions.occurredAt,
      });

    return { duplicate: false, transaction: { ...inserted, category } };
  });
