import type { DayTypeTotal } from "@/features/transactions/statement";
import {
  addDaysToKey,
  addMonthsToKey,
  type DateRange,
  formatDayHeading,
  formatMonthShort,
  formatPeriodLabel,
  getPeriodRange,
  isDateKeyInRange,
  isValidDateKey,
  todayKey,
} from "@/lib/dates";

/**
 * Entradas x Saídas (Relatórios, SPEC §6). O estado fica na URL, em pt-BR:
 *
 * - Mensal (padrão): `?meses=6&ate=2026-12`: barras de entradas e saídas de
 *   cada mês, com o saldo do mês. A janela termina no mês `ate`.
 * - Diário: `?modo=diario&mes=2026-12`: saídas de cada dia e o saldo
 *   acumulado do mês, começando do zero no dia 1.
 *
 * Valor ausente ou inválido cai no padrão (mês atual de São Paulo), sem erro.
 */

export const CASH_FLOW_PATH = "/relatorios/entradas-saidas";

export const MONTH_WINDOWS = [6, 12] as const;
export type MonthWindow = (typeof MONTH_WINDOWS)[number];

export type CashFlowState =
  | {
      mode: "monthly";
      months: MonthWindow;
      /** Primeiro dia (`yyyy-mm-01`) do último mês da janela. */
      endMonthKey: string;
    }
  | {
      mode: "daily";
      /** Primeiro dia (`yyyy-mm-01`) do mês. */
      monthKey: string;
    };

export type CashFlowMode = CashFlowState["mode"];

type SearchParams = Record<string, string | string[] | undefined>;

const MONTH_PARAM = /^\d{4}-\d{2}$/;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** `yyyy-mm` da URL como `yyyy-mm-01`; inválido ou ausente, o mês atual. */
function parseMonth(value: string | undefined, now: Date): string {
  if (value && MONTH_PARAM.test(value) && isValidDateKey(`${value}-01`)) {
    return `${value}-01`;
  }
  return currentMonthKey(now);
}

function currentMonthKey(now: Date): string {
  return getPeriodRange("month", todayKey(now)).startKey;
}

export function parseCashFlowParams(
  params: SearchParams,
  now: Date = new Date(),
): CashFlowState {
  if (first(params.modo) === "diario") {
    return { mode: "daily", monthKey: parseMonth(first(params.mes), now) };
  }
  return {
    mode: "monthly",
    months: first(params.meses) === "12" ? 12 : 6,
    endMonthKey: parseMonth(first(params.ate), now),
  };
}

/** Endereço do relatório num estado; volta igual pelo `parseCashFlowParams`. */
export function cashFlowHref(state: CashFlowState): string {
  if (state.mode === "daily") {
    return `${CASH_FLOW_PATH}?modo=diario&mes=${state.monthKey.slice(0, 7)}`;
  }
  return `${CASH_FLOW_PATH}?meses=${state.months}&ate=${state.endMonthKey.slice(0, 7)}`;
}

/** Dias cobertos: os N meses da janela ou o mês do modo diário. */
export function cashFlowRange(state: CashFlowState): DateRange {
  if (state.mode === "daily") return getPeriodRange("month", state.monthKey);
  return {
    startKey: addMonthsToKey(state.endMonthKey, -(state.months - 1)),
    endKey: getPeriodRange("month", state.endMonthKey).endKey,
  };
}

/** Setas ‹ ›: no mensal, anda a janela inteira (6 ou 12 meses); no diário, 1 mês. */
export function shiftCashFlow(
  state: CashFlowState,
  direction: 1 | -1,
): CashFlowState {
  if (state.mode === "daily") {
    return { ...state, monthKey: addMonthsToKey(state.monthKey, direction) };
  }
  return {
    ...state,
    endMonthKey: addMonthsToKey(state.endMonthKey, direction * state.months),
  };
}

/**
 * Troca Mensal ↔ Diário mantendo o mês: o diário abre no último mês da
 * janela; o mensal (6 meses) termina no mês que estava aberto.
 */
export function withCashFlowMode(
  state: CashFlowState,
  mode: CashFlowMode,
): CashFlowState {
  if (state.mode === mode) return state;
  return state.mode === "monthly"
    ? { mode: "daily", monthKey: state.endMonthKey }
    : { mode: "monthly", months: 6, endMonthKey: state.monthKey };
}

/** Troca a janela (6 ou 12 meses), mantendo o último mês. */
export function withMonthWindow(
  state: Extract<CashFlowState, { mode: "monthly" }>,
  months: MonthWindow,
): CashFlowState {
  return { ...state, months };
}

/**
 * "Hoje" do `PeriodNav`: `null` quando o período na tela já contém hoje; senão,
 * o mesmo modo (e janela) terminando no mês atual.
 */
export function cashFlowTodayHref(
  state: CashFlowState,
  now: Date = new Date(),
): string | null {
  if (isDateKeyInRange(todayKey(now), cashFlowRange(state))) return null;
  const monthKey = currentMonthKey(now);
  return cashFlowHref(
    state.mode === "daily"
      ? { ...state, monthKey }
      : { ...state, endMonthKey: monthKey },
  );
}

/**
 * Rótulo do período: "jul a dez de 2026", "jul/26 a jun/27" ou, no diário,
 * "Dezembro de 2026".
 */
export function cashFlowLabel(
  state: CashFlowState,
  now: Date = new Date(),
): string {
  if (state.mode === "daily") {
    return formatPeriodLabel("month", state.monthKey, now);
  }
  const { startKey, endKey } = cashFlowRange(state);
  const startYear = startKey.slice(0, 4);
  const endYear = endKey.slice(0, 4);
  if (startYear === endYear) {
    return `${formatMonthShort(startKey)} a ${formatMonthShort(endKey)} de ${endYear}`;
  }
  return `${formatMonthShort(startKey, true)} a ${formatMonthShort(endKey, true)}`;
}

// ---------------------------------------------------------------------------
// Séries do gráfico
// ---------------------------------------------------------------------------

export type MonthlyPoint = {
  /** Primeiro dia do mês (`yyyy-mm-01`). */
  monthKey: string;
  /** Rótulo do eixo: "jul"; janeiro, numa janela que vira o ano, "jan/27". */
  label: string;
  /** Título do tooltip e da lista: "Julho de 2026". */
  title: string;
  incomeCents: number;
  expenseCents: number;
  /**
   * Entradas − saídas do mês; `null` nos meses depois do atual sem lançamento
   * (a linha não avança pelo futuro vazio).
   */
  balanceCents: number | null;
};

/**
 * Um ponto por mês da janela, em ordem, com zero nos meses sem lançamento.
 * Soma os totais por dia do extrato: o total de cada mês é o mesmo do extrato
 * daquele mês, sem filtros.
 */
export function buildMonthlySeries(
  totals: readonly DayTypeTotal[],
  state: Extract<CashFlowState, { mode: "monthly" }>,
  now: Date = new Date(),
): MonthlyPoint[] {
  const range = cashFlowRange(state);
  const today = todayKey(now);
  const crossesYear = range.startKey.slice(0, 4) !== range.endKey.slice(0, 4);

  const points: MonthlyPoint[] = [];
  const byMonth = new Map<string, MonthlyPoint>();
  for (let i = 0; i < state.months; i++) {
    const monthKey = addMonthsToKey(range.startKey, i);
    const point: MonthlyPoint = {
      monthKey,
      label: formatMonthShort(
        monthKey,
        crossesYear && monthKey.slice(5, 7) === "01",
      ),
      title: formatPeriodLabel("month", monthKey, now),
      incomeCents: 0,
      expenseCents: 0,
      balanceCents: null,
    };
    points.push(point);
    byMonth.set(monthKey.slice(0, 7), point);
  }

  for (const { dateKey, type, totalCents } of totals) {
    if (!isDateKeyInRange(dateKey, range)) continue;
    const point = byMonth.get(dateKey.slice(0, 7));
    if (!point) continue;
    if (type === "income") point.incomeCents += totalCents;
    else point.expenseCents += totalCents;
  }

  for (const point of points) {
    const hasTransactions = point.incomeCents > 0 || point.expenseCents > 0;
    if (point.monthKey <= today || hasTransactions) {
      point.balanceCents = point.incomeCents - point.expenseCents;
    }
  }
  return points;
}

export type DailyPoint = {
  dateKey: string;
  /** Dia do mês (1 a 31): o rótulo do eixo. */
  day: number;
  /** Título do tooltip e da lista: "Hoje", "Ontem", "qua, 9 de dez". */
  title: string;
  incomeCents: number;
  expenseCents: number;
  /**
   * Saldo acumulado do mês até o fim do dia, começando do zero no dia 1;
   * `null` depois de hoje e do último dia com lançamento (a linha para ali).
   */
  cumulativeCents: number | null;
};

/** Um ponto por dia do mês, com zero nos dias sem lançamento. */
export function buildDailySeries(
  totals: readonly DayTypeTotal[],
  monthKey: string,
  now: Date = new Date(),
): DailyPoint[] {
  const range = getPeriodRange("month", monthKey);
  const today = todayKey(now);

  const byDay = new Map<string, { income: number; expense: number }>();
  for (const { dateKey, type, totalCents } of totals) {
    if (!isDateKeyInRange(dateKey, range)) continue;
    const day = byDay.get(dateKey) ?? { income: 0, expense: 0 };
    if (type === "income") day.income += totalCents;
    else day.expense += totalCents;
    byDay.set(dateKey, day);
  }

  // A linha vai até hoje ou até o último lançamento, se houver um com data futura.
  const lineEnd = [...byDay.keys()].reduce(
    (last, dateKey) => (dateKey > last ? dateKey : last),
    today,
  );

  const points: DailyPoint[] = [];
  let cumulative = 0;
  for (
    let dateKey = range.startKey;
    dateKey <= range.endKey;
    dateKey = addDaysToKey(dateKey, 1)
  ) {
    const { income = 0, expense = 0 } = byDay.get(dateKey) ?? {};
    cumulative += income - expense;
    points.push({
      dateKey,
      day: Number(dateKey.slice(8, 10)),
      title: formatDayHeading(dateKey, now),
      incomeCents: income,
      expenseCents: expense,
      cumulativeCents: dateKey <= lineEnd ? cumulative : null,
    });
  }
  return points;
}

/** Dias marcados no eixo do diário: 1, 5, 10, 15, 20, 25 e 30 (se houver). */
export function dailyAxisTicks(lastDay: number): number[] {
  const ticks = [1];
  for (let day = 5; day <= lastDay; day += 5) ticks.push(day);
  return ticks;
}

/** Dias com algum lançamento, do mais recente para o mais antigo (lista do diário). */
export function daysWithTransactions(
  points: readonly DailyPoint[],
): DailyPoint[] {
  return points
    .filter((point) => point.incomeCents > 0 || point.expenseCents > 0)
    .reverse();
}
