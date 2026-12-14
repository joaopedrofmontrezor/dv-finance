import { resolveDescription } from "@/features/transactions/rules";
import { dateKeyToNoon } from "@/lib/dates";

import type { RecurringRuleInput } from "./schemas";

/**
 * Colunas gravadas ao criar ou editar uma regra. Não inclui `lastGeneratedOn`
 * nem `active`: editar uma regra afeta só as ocorrências futuras, e os
 * lançamentos já gerados ficam como estão (SPEC §8, §11).
 */
export function toRuleColumns(
  input: RecurringRuleInput,
  categoryName: string | null,
) {
  return {
    type: input.type,
    amountCents: input.amountCents,
    description: resolveDescription(input.description, categoryName),
    categoryId: input.categoryId,
    nature: input.nature,
    frequency: input.frequency,
    startDate: input.startDate,
    endDate: input.endDate,
  };
}

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

/** Ativas primeiro; dentro de cada grupo, por descrição em ordem pt-BR. */
export function sortRecurringRules<
  T extends { active: boolean; description: string },
>(rules: T[]): T[] {
  return [...rules].sort(
    (a, b) =>
      Number(b.active) - Number(a.active) ||
      collator.compare(a.description, b.description),
  );
}

/** O que a geração lê da regra para montar o lançamento. */
type RuleForTransaction = {
  id: string;
  userId: string;
  type: "income" | "expense";
  amountCents: number;
  description: string;
  categoryId: string | null;
  nature: "fixed" | "variable" | null;
};

/** `"<rule_id>:<yyyy-mm-dd>"`: garante a idempotência (SPEC §4, §8). */
export function recurrenceKey(ruleId: string, dateKey: string): string {
  return `${ruleId}:${dateKey}`;
}

/**
 * Lançamento gerado por uma regra numa data: `source = recurring`, às 12:00
 * de São Paulo daquele dia.
 */
export function toGeneratedTransaction(
  rule: RuleForTransaction,
  dateKey: string,
) {
  return {
    userId: rule.userId,
    type: rule.type,
    amountCents: rule.amountCents,
    description: rule.description,
    categoryId: rule.categoryId,
    nature: rule.nature,
    occurredAt: dateKeyToNoon(dateKey),
    source: "recurring" as const,
    recurringRuleId: rule.id,
    recurrenceKey: recurrenceKey(rule.id, dateKey),
  };
}
