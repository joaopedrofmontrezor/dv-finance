import { asc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { toDateKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { recurringRules, recurringRuns, transactions } from "@/lib/db/schema";
import {
  insertRule,
  insertTransaction,
  insertUser,
  waitForBlockedConnections,
} from "@/test/db/fixtures";

import {
  generateDueRecurring,
  generateRule,
  runDailyRecurring,
  runRecurringCron,
} from "./generate";
import { recurrenceKey } from "./rules";

/** 12:00 em São Paulo: vencem 10/01, 10/02 e 10/03 da regra padrão. */
const NOW = new Date("2026-03-15T15:00:00Z");
const TODAY = "2026-03-15";
const DUE = ["2026-01-10", "2026-02-10", "2026-03-10"];

let userId: string;

beforeEach(async () => {
  userId = (await insertUser()).id;
});

async function generatedDates(ruleId: string) {
  const rows = await db
    .select({ occurredAt: transactions.occurredAt })
    .from(transactions)
    .where(eq(transactions.recurringRuleId, ruleId))
    .orderBy(asc(transactions.occurredAt));
  return rows.map((row) => toDateKey(row.occurredAt));
}

async function lastGeneratedOn(ruleId: string) {
  const [rule] = await db
    .select({ value: recurringRules.lastGeneratedOn })
    .from(recurringRules)
    .where(eq(recurringRules.id, ruleId));
  return rule.value;
}

describe("generateDueRecurring", () => {
  it("cria as ocorrências vencidas uma vez só", async () => {
    const rule = await insertRule(userId);

    expect(await generateDueRecurring(userId, TODAY)).toEqual({ created: 3 });
    expect(await generateDueRecurring(userId, TODAY)).toEqual({ created: 0 });

    expect(await generatedDates(rule.id)).toEqual(DUE);
    expect(await lastGeneratedOn(rule.id)).toBe("2026-03-10");
  });

  it("não recria um lançamento gerado que foi excluído", async () => {
    const rule = await insertRule(userId);
    await generateDueRecurring(userId, TODAY);
    await db
      .delete(transactions)
      .where(eq(transactions.recurrenceKey, recurrenceKey(rule.id, DUE[1])));

    expect(await generateDueRecurring(userId, TODAY)).toEqual({ created: 0 });
    expect(await generatedDates(rule.id)).toEqual([DUE[0], DUE[2]]);
  });

  it("pula a ocorrência que já existe e cria as outras (on conflict)", async () => {
    const rule = await insertRule(userId);
    const existing = await insertTransaction(userId, {
      source: "recurring",
      recurringRuleId: rule.id,
      recurrenceKey: recurrenceKey(rule.id, DUE[1]),
      occurredAt: new Date("2026-02-10T15:00:00Z"),
      amountCents: 777,
    });

    expect(await generateDueRecurring(userId, TODAY)).toEqual({ created: 2 });

    expect(await generatedDates(rule.id)).toEqual(DUE);
    const [kept] = await db
      .select({ amountCents: transactions.amountCents })
      .from(transactions)
      .where(eq(transactions.id, existing.id));
    expect(kept.amountCents).toBe(777);
  });

  it("espera quem está com a regra e lê o estado que ele deixou (for update)", async () => {
    const rule = await insertRule(userId);
    let waiting!: Promise<number>;

    // Outra geração trava a regra e a marca como já gerada até março.
    await db.transaction(async (tx) => {
      await tx
        .select()
        .from(recurringRules)
        .where(eq(recurringRules.id, rule.id))
        .for("update");
      waiting = generateRule(userId, rule.id, TODAY);
      await waitForBlockedConnections(1);
      await tx
        .update(recurringRules)
        .set({ lastGeneratedOn: "2026-03-10" })
        .where(eq(recurringRules.id, rule.id));
    });

    // Se tivesse lido antes de esperar, criaria as três ocorrências.
    expect(await waiting).toBe(0);
    expect(await generatedDates(rule.id)).toEqual([]);
  });
});

describe("cron e abertura do app", () => {
  it("ao mesmo tempo, não duplicam nem deixam ocorrência de fora", async () => {
    const monthly = await insertRule(userId);
    const weekly = await insertRule(userId, { frequency: "weekly" });

    const [cron] = await Promise.all([
      runRecurringCron(NOW),
      runDailyRecurring(userId, NOW),
      runDailyRecurring(userId, NOW),
    ]);

    expect(cron.errors).toEqual([]);
    expect(await generatedDates(monthly.id)).toEqual(DUE);
    // Sábados de 10/01 a 14/03.
    expect(await generatedDates(weekly.id)).toHaveLength(10);
    expect(await db.select().from(recurringRuns)).toEqual([
      { userId, ranOn: TODAY },
    ]);
  });

  it("o cron gera para todos e marca o dia: a abertura do app não repete", async () => {
    const other = await insertUser("Outra pessoa");
    await insertRule(userId);
    await insertRule(other.id);

    const { summary } = await runRecurringCron(NOW);
    expect(summary).toEqual({ date: TODAY, users: 2, created: 6, failed: 0 });

    // Criada depois da geração do dia: só entra no dia seguinte.
    const late = await insertRule(userId, { startDate: TODAY });
    await runDailyRecurring(userId, NOW);
    expect(await generatedDates(late.id)).toEqual([]);

    await runDailyRecurring(userId, new Date("2026-03-16T15:00:00Z"));
    expect(await generatedDates(late.id)).toEqual([TODAY]);
  });

  it("regra pausada não gera", async () => {
    const rule = await insertRule(userId, { active: false });

    const { summary } = await runRecurringCron(NOW);

    expect(summary).toMatchObject({ users: 0, created: 0 });
    expect(await generatedDates(rule.id)).toEqual([]);
  });

  it("a falha de um usuário não impede os outros, e a próxima execução completa", async () => {
    const other = await insertUser("Outra pessoa");
    const broken = await insertRule(userId);
    const healthy = await insertRule(other.id);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Faz o banco recusar os lançamentos desta regra.
    await db.execute(sql`create function reject_rule() returns trigger as $$
      begin raise exception 'recusado'; end $$ language plpgsql`);

    try {
      await db.execute(
        sql.raw(`create trigger reject_rule before insert on transactions
          for each row when (new.recurring_rule_id = '${broken.id}')
          execute function reject_rule()`),
      );
      const { summary, errors } = await runRecurringCron(NOW);
      expect(summary).toMatchObject({ users: 2, created: 3, failed: 1 });
      expect(errors).toHaveLength(1);
      expect(log).toHaveBeenCalledOnce();
    } finally {
      await db.execute(sql`drop function reject_rule() cascade`);
    }

    expect(await generatedDates(healthy.id)).toEqual(DUE);
    expect(await lastGeneratedOn(broken.id)).toBeNull();
    await runDailyRecurring(userId, NOW);
    expect(await generatedDates(broken.id)).toEqual(DUE);
  });
});
