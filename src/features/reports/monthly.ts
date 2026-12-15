import {
  addMonthsToKey,
  type DateRange,
  formatPeriodLabel,
  formatRangeLabel,
  getPeriodRange,
  isDateKeyInRange,
  samePeriodLastMonth,
  todayKey,
} from "@/lib/dates";
import type { TransactionNature } from "@/lib/db/schema/transactions";

import { parseCalendarMonth } from "./calendar";

/**
 * Relatório mensal por categoria (Relatórios → Mensal, SPEC §6). O mês fica na
 * URL como no calendário: `/relatorios/mensal?mes=2026-12`. Valor ausente ou
 * inválido cai no mês atual de São Paulo.
 */

export const MONTHLY_REPORT_PATH = "/relatorios/mensal";

/** Primeiro dia (`yyyy-mm-01`) do mês pedido na URL ou, sem ele, do mês atual. */
export const parseMonthlyReportMonth = parseCalendarMonth;

/** Endereço do relatório mensal num mês (qualquer dia dele serve). */
export function monthlyReportHref(dateKey: string): string {
  return `${MONTHLY_REPORT_PATH}?mes=${dateKey.slice(0, 7)}`;
}

// ---------------------------------------------------------------------------
// Base da comparação
// ---------------------------------------------------------------------------

export type MonthlyComparisonRanges = {
  /** O mês inteiro na tela: é o que a rosca e a lista mostram. */
  current: DateRange;
  /** Com o que a variação compara. */
  previous: DateRange;
  /** Se o mês na tela é o atual (aí a base é o "mesmo período"). */
  isCurrentMonth: boolean;
};

/**
 * Intervalos do relatório. Num mês que não é o atual, compara o mês inteiro
 * com o mês anterior inteiro. No mês atual, que ainda não acabou, compara com
 * o mesmo período do mês anterior (dia 1 até o mesmo dia, limitado ao último
 * dia dele nos dias 29 a 31), como a Início.
 */
export function monthlyComparisonRanges(
  monthKey: string,
  now: Date = new Date(),
): MonthlyComparisonRanges {
  const current = getPeriodRange("month", monthKey);
  const today = todayKey(now);
  const isCurrentMonth = isDateKeyInRange(today, current);
  const previous = isCurrentMonth
    ? samePeriodLastMonth(today)
    : getPeriodRange("month", addMonthsToKey(current.startKey, -1));
  return { current, previous, isCurrentMonth };
}

/**
 * Legenda da base da comparação: "Variação comparada com 1 a 15 de nov" no
 * mês atual; "Variação comparada com novembro de 2026" nos outros.
 */
export function comparisonBaseLabel(
  ranges: MonthlyComparisonRanges,
  now: Date = new Date(),
): string {
  const base = ranges.isCurrentMonth
    ? formatRangeLabel(ranges.previous, now)
    : formatPeriodLabel("month", ranges.previous.startKey, now).toLowerCase();
  return `Variação comparada com ${base}`;
}

// ---------------------------------------------------------------------------
// Gastos por categoria
// ---------------------------------------------------------------------------

export type CategoryRef = {
  id: string;
  name: string;
  icon: string;
  color: string;
};

/** Soma das saídas de uma categoria e natureza; `category` nulo = "A categorizar". */
export type CategoryNatureTotal = {
  category: CategoryRef | null;
  nature: TransactionNature | null;
  totalCents: number;
};

/**
 * Variação de uma categoria sobre a base. `percent` é o tamanho da variação
 * sobre a base, sem sinal; `null` quando a base é zero ("Novo").
 */
export type CategoryChange = {
  deltaCents: number;
  percent: number | null;
};

export type CategoryRow = {
  /** Id da categoria ou `UNCATEGORIZED_KEY`. */
  key: string;
  category: CategoryRef | null;
  totalCents: number;
  previousCents: number;
  change: CategoryChange;
};

export type NatureSplit = { fixedCents: number; variableCents: number };

export type MonthlyBreakdown = {
  /** Total de saídas do mês: a soma de `rows` (e de `nature`). */
  totalCents: number;
  /**
   * Categorias com gasto no mês, da maior para a menor, e depois as que só
   * tiveram gasto na base (com R$ 0 e ↓ 100%).
   */
  rows: CategoryRow[];
  nature: NatureSplit;
  /** Categoria com o maior aumento em R$; `null` se nenhuma aumentou. */
  topIncrease: CategoryRow | null;
};

export const UNCATEGORIZED_KEY = "uncategorized";
export const UNCATEGORIZED_NAME = "A categorizar";

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

function rowKey(category: CategoryRef | null): string {
  return category?.id ?? UNCATEGORIZED_KEY;
}

function rowName(row: Pick<CategoryRow, "category">): string {
  return row.category?.name ?? UNCATEGORIZED_NAME;
}

/** Variação do valor atual sobre a base, com o % arredondado. */
export function categoryChange(
  currentCents: number,
  previousCents: number,
): CategoryChange {
  const deltaCents = currentCents - previousCents;
  if (previousCents <= 0) return { deltaCents, percent: null };
  return {
    deltaCents,
    percent: Math.round((Math.abs(deltaCents) * 100) / previousCents),
  };
}

/**
 * Junta as somas por categoria e natureza do mês (`current`) e da base da
 * comparação (`previous`). Como cada saída cai em exatamente uma linha (as sem
 * categoria vão para "A categorizar"), a soma das categorias é o total de
 * saídas do mês, e fixos + variáveis também.
 */
export function buildMonthlyBreakdown(
  current: readonly CategoryNatureTotal[],
  previous: readonly CategoryNatureTotal[],
): MonthlyBreakdown {
  const rows = new Map<string, CategoryRow>();
  const nature: NatureSplit = { fixedCents: 0, variableCents: 0 };
  let totalCents = 0;

  const rowFor = (category: CategoryRef | null) => {
    const key = rowKey(category);
    let row = rows.get(key);
    if (!row) {
      row = {
        key,
        category,
        totalCents: 0,
        previousCents: 0,
        change: { deltaCents: 0, percent: null },
      };
      rows.set(key, row);
    }
    return row;
  };

  for (const item of current) {
    rowFor(item.category).totalCents += item.totalCents;
    totalCents += item.totalCents;
    // Saída sempre tem natureza (check no banco); sem ela, conta como variável.
    if (item.nature === "fixed") nature.fixedCents += item.totalCents;
    else nature.variableCents += item.totalCents;
  }
  for (const item of previous) {
    rowFor(item.category).previousCents += item.totalCents;
  }

  const all = [...rows.values()].map((row) => ({
    ...row,
    change: categoryChange(row.totalCents, row.previousCents),
  }));

  const withSpending = all
    .filter((row) => row.totalCents > 0)
    .sort(
      (a, b) =>
        b.totalCents - a.totalCents || collator.compare(rowName(a), rowName(b)),
    );
  const onlyPrevious = all
    .filter((row) => row.totalCents <= 0)
    .sort(
      (a, b) =>
        b.previousCents - a.previousCents ||
        collator.compare(rowName(a), rowName(b)),
    );
  const sorted = [...withSpending, ...onlyPrevious];

  let topIncrease: CategoryRow | null = null;
  for (const row of sorted) {
    if (
      row.change.deltaCents > 0 &&
      (!topIncrease || row.change.deltaCents > topIncrease.change.deltaCents)
    ) {
      topIncrease = row;
    }
  }

  return { totalCents, rows: sorted, nature, topIncrease };
}

/**
 * Parte de um todo em % inteiro, para exibir: "32%", "<1%" para uma parte
 * pequena que arredonda para zero, "0%" sem parte. O percentual não é um
 * valor em R$: continua visível com o botão de olho.
 */
export function formatShare(partCents: number, wholeCents: number): string {
  if (partCents <= 0 || wholeCents <= 0) return "0%";
  return formatPercent(Math.round((partCents * 100) / wholeCents));
}

/**
 * % inteiro já calculado, de uma variação que existe: 0 vira "<1%". Sem
 * variação (R$ 0), quem exibe mostra "igual" em vez de chamar esta função.
 */
export function formatPercent(percent: number): string {
  if (percent <= 0) return "<1%";
  return `${percent.toLocaleString("pt-BR")}%`;
}
