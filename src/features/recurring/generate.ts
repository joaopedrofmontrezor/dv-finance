import { and, eq, sql } from "drizzle-orm";

import { reportFailure } from "@/lib/alerts";
import { todayKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { recurringRules, recurringRuns, transactions } from "@/lib/db/schema";
import { describeError } from "@/lib/errors";

import type { RecurringCronSummary } from "./cron";
import { dueOccurrences } from "./occurrences";
import { toGeneratedTransaction } from "./rules";

/** Linhas por `insert`: fica longe do limite de parâmetros do Postgres. */
const INSERT_CHUNK_SIZE = 500;

/**
 * Cria os lançamentos das ocorrências vencidas até `until` (inclusive) das
 * regras ativas do usuário (SPEC §8). Idempotente: cada regra roda numa
 * transação que trava a linha dela, insere com "on conflict do nothing" na
 * `recurrence_key` e só então avança o `last_generated_on`.
 *
 * O `userId` vem sempre da sessão ou do cron, nunca do cliente.
 */
export async function generateDueRecurring(
  userId: string,
  until: string,
): Promise<{ created: number }> {
  const rules = await db
    .select({ id: recurringRules.id })
    .from(recurringRules)
    .where(
      and(eq(recurringRules.userId, userId), eq(recurringRules.active, true)),
    );

  let created = 0;
  for (const rule of rules) {
    created += await generateRule(userId, rule.id, until);
  }
  return { created };
}

/**
 * Gera as ocorrências vencidas de uma regra do usuário. Devolve quantos
 * lançamentos foram criados (os que já existiam não contam).
 */
export async function generateRule(
  userId: string,
  ruleId: string,
  until: string,
): Promise<number> {
  return db.transaction(async (tx) => {
    // `for update`: o cron e a abertura do app ao mesmo tempo não leem o
    // mesmo `last_generated_on`; o segundo espera o primeiro terminar.
    const [rule] = await tx
      .select()
      .from(recurringRules)
      .where(
        and(eq(recurringRules.id, ruleId), eq(recurringRules.userId, userId)),
      )
      .for("update");
    if (!rule) return 0;

    const dates = dueOccurrences(rule, until);
    if (dates.length === 0) return 0;

    let created = 0;
    for (let start = 0; start < dates.length; start += INSERT_CHUNK_SIZE) {
      const rows = dates
        .slice(start, start + INSERT_CHUNK_SIZE)
        .map((date) => toGeneratedTransaction(rule, date));
      const inserted = await tx
        .insert(transactions)
        .values(rows)
        .onConflictDoNothing({ target: transactions.recurrenceKey })
        .returning({ id: transactions.id });
      created += inserted.length;
    }

    await tx
      .update(recurringRules)
      .set({
        lastGeneratedOn: dates[dates.length - 1],
        // A geração não é uma edição da regra.
        updatedAt: rule.updatedAt,
      })
      .where(eq(recurringRules.id, rule.id));

    return created;
  });
}

/**
 * Reserva a geração do dia para o usuário: `true` só na primeira chamada do
 * dia (atômico, vale entre instâncias da Vercel).
 */
async function claimDailyRun(userId: string, today: string): Promise<boolean> {
  const claimed = await db
    .insert(recurringRuns)
    .values({ userId, ranOn: today })
    .onConflictDoUpdate({
      target: recurringRuns.userId,
      set: { ranOn: sql`excluded.ran_on` },
      setWhere: sql`${recurringRuns.ranOn} < excluded.ran_on`,
    })
    .returning({ userId: recurringRuns.userId });
  return claimed.length > 0;
}

/** Desfaz a reserva do dia, para a próxima abertura tentar de novo. */
async function releaseDailyRun(userId: string, today: string) {
  await db
    .delete(recurringRuns)
    .where(
      and(eq(recurringRuns.userId, userId), eq(recurringRuns.ranOn, today)),
    );
}

/**
 * Garantia ao abrir o app (SPEC §8): gera os recorrentes do usuário no máximo
 * uma vez por dia. Feita para rodar dentro do `after()`, fora da renderização;
 * nunca lança erro. Se falhar, avisa no check dos recorrentes; o sucesso não
 * avisa, para não esconder um cron que parou de rodar.
 */
export async function runDailyRecurring(
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  const today = todayKey(now);
  try {
    if (!(await claimDailyRun(userId, today))) return;
  } catch (error) {
    console.error(
      "[recurring] falha ao reservar a geração do dia",
      describeError(error),
    );
    await reportFailure(
      "recurring",
      "[recurring] falha ao reservar a geração do dia",
      [error],
    );
    return;
  }

  try {
    await generateDueRecurring(userId, today);
  } catch (error) {
    console.error(
      "[recurring] falha ao gerar recorrentes",
      describeError(error),
    );
    await releaseDailyRun(userId, today).catch(() => {});
    await reportFailure("recurring", "[recurring] falha ao gerar recorrentes", [
      error,
    ]);
  }
}

/**
 * Cron diário (SPEC §8): gera para todos os usuários com regra ativa, até hoje
 * em São Paulo, e marca o dia como feito (a abertura do app não repete). A
 * falha de um usuário não interrompe os outros: volta em `errors`.
 */
export async function runRecurringCron(
  now: Date = new Date(),
): Promise<{ summary: RecurringCronSummary; errors: unknown[] }> {
  const today = todayKey(now);
  const users = await db
    .selectDistinct({ userId: recurringRules.userId })
    .from(recurringRules)
    .where(eq(recurringRules.active, true));

  let created = 0;
  const errors: unknown[] = [];
  for (const { userId } of users) {
    try {
      const result = await generateDueRecurring(userId, today);
      created += result.created;
      await claimDailyRun(userId, today);
    } catch (error) {
      errors.push(error);
      console.error(
        "[recurring] cron: falha ao gerar para um usuário",
        describeError(error),
      );
    }
  }

  return {
    summary: {
      date: today,
      users: users.length,
      created,
      failed: errors.length,
    },
    errors,
  };
}
