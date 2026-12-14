import { toDateKey } from "@/lib/dates";
import type { TransactionType } from "@/lib/db/schema/transactions";

/** Soma das entradas ou das saídas de um dia (em São Paulo), em centavos. */
export type DayTypeTotal = {
  dateKey: string;
  type: TransactionType;
  totalCents: number;
};

export type StatementSummary = {
  incomeCents: number;
  expenseCents: number;
  /** Entradas − saídas; pode ser negativo. */
  balanceCents: number;
};

export type StatementDay<T> = {
  dateKey: string;
  /** Saldo do dia (entradas − saídas), de todos os lançamentos do dia, não só dos carregados. */
  balanceCents: number;
  items: T[];
};

/** Resumo do período a partir dos totais por dia. */
export function summarizeTotals(
  totals: readonly DayTypeTotal[],
): StatementSummary {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const { type, totalCents } of totals) {
    if (type === "income") incomeCents += totalCents;
    else expenseCents += totalCents;
  }
  return {
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents,
  };
}

/** Saldo de cada dia (`yyyy-mm-dd` → centavos). */
export function dailyBalances(
  totals: readonly DayTypeTotal[],
): Map<string, number> {
  const balances = new Map<string, number>();
  for (const { dateKey, type, totalCents } of totals) {
    const signed = type === "income" ? totalCents : -totalCents;
    balances.set(dateKey, (balances.get(dateKey) ?? 0) + signed);
  }
  return balances;
}

/**
 * Agrupa os lançamentos (já do mais recente para o mais antigo) por dia de
 * São Paulo, mantendo a ordem. O saldo de cada dia vem dos totais do banco,
 * então fica certo mesmo quando a lista foi cortada no meio de um dia.
 */
export function groupByDay<T extends { occurredAt: Date }>(
  items: readonly T[],
  totals: readonly DayTypeTotal[],
): StatementDay<T>[] {
  const balances = dailyBalances(totals);
  const days: StatementDay<T>[] = [];

  for (const item of items) {
    const dateKey = toDateKey(item.occurredAt);
    const last = days.at(-1);
    if (last?.dateKey === dateKey) {
      last.items.push(item);
    } else {
      days.push({
        dateKey,
        balanceCents: balances.get(dateKey) ?? 0,
        items: [item],
      });
    }
  }
  return days;
}
