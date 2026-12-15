import type { DayTypeTotal } from "@/features/transactions/statement";
import {
  addDaysToKey,
  formatLongDay,
  getPeriodRange,
  isValidDateKey,
  todayKey,
} from "@/lib/dates";
import { formatBRL } from "@/lib/money";

/**
 * Calendário de gastos (Relatórios → Calendário, SPEC §6). O mês fica na URL
 * como `yyyy-mm`: `/relatorios?mes=2026-12`. Valor ausente ou inválido cai no
 * mês atual (de São Paulo), sem erro.
 */

export const CALENDAR_PATH = "/relatorios";

const MONTH_PARAM = /^\d{4}-\d{2}$/;

type SearchParams = Record<string, string | string[] | undefined>;

/** Primeiro dia (`yyyy-mm-01`) do mês pedido na URL ou, sem ele, do mês atual. */
export function parseCalendarMonth(
  params: SearchParams,
  now: Date = new Date(),
): string {
  const raw = params.mes;
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value && MONTH_PARAM.test(value) && isValidDateKey(`${value}-01`)) {
    return `${value}-01`;
  }
  return getPeriodRange("month", todayKey(now)).startKey;
}

/** Endereço do calendário num mês (qualquer dia dele serve). */
export function calendarHref(dateKey: string): string {
  return `${CALENDAR_PATH}?mes=${dateKey.slice(0, 7)}`;
}

/** Total de saídas de cada dia (`yyyy-mm-dd` → centavos); as entradas ficam de fora. */
export function expenseTotalsByDay(
  totals: readonly DayTypeTotal[],
): Map<string, number> {
  const byDay = new Map<string, number>();
  for (const { dateKey, type, totalCents } of totals) {
    if (type !== "expense") continue;
    byDay.set(dateKey, (byDay.get(dateKey) ?? 0) + totalCents);
  }
  return byDay;
}

/** 0 = sem gasto; 1 a 4 = quartil do dia entre os dias com gasto. */
export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

/**
 * Nível de cor de cada valor, por quartil entre os valores positivos: os 25%
 * menores ficam no nível 1 e os 25% maiores no 4. Assim um gasto muito alto
 * (ex.: aluguel) não deixa todos os outros dias com a mesma cor, como
 * aconteceria dividindo pelo maior.
 *
 * Cada valor fica no meio da sua posição na fila (percentil `(posição + ½) / n`),
 * e valores repetidos dividem a mesma posição média: dias com o mesmo gasto
 * têm sempre a mesma cor. Com poucos dias as faixas continuam espalhadas: com
 * 2 dias, níveis 2 e 4; com 1 dia (ou todos iguais), nível 3.
 */
export function quartileLevels(
  values: Iterable<number>,
): Map<number, IntensityLevel> {
  const sorted = [...values].filter((value) => value > 0).sort((a, b) => a - b);
  const levels = new Map<number, IntensityLevel>();
  const n = sorted.length;

  let first = 0;
  while (first < n) {
    const value = sorted[first];
    let last = first;
    while (last + 1 < n && sorted[last + 1] === value) last++;

    const percentile = ((first + last) / 2 + 0.5) / n;
    const level = Math.min(4, Math.floor(percentile * 4) + 1) as IntensityLevel;
    levels.set(value, level);
    first = last + 1;
  }
  return levels;
}

export type CalendarDay = {
  dateKey: string;
  /** Dia do mês (1 a 31). */
  day: number;
  /** Total de saídas do dia, em centavos. */
  expenseCents: number;
  level: IntensityLevel;
  isToday: boolean;
};

/** Uma semana de segunda a domingo; `null` = dia de outro mês (célula vazia). */
export type CalendarWeek = (CalendarDay | null)[];

/**
 * Grade do mês, de segunda a domingo (SPEC §3.2), com células vazias antes do
 * dia 1 e depois do último dia. Cada dia traz o gasto e o nível de cor.
 */
export function buildCalendarWeeks(
  monthKey: string,
  expenseByDay: ReadonlyMap<string, number>,
  today: string,
): CalendarWeek[] {
  const month = getPeriodRange("month", monthKey);
  const gridStart = getPeriodRange("week", month.startKey).startKey;
  const gridEnd = getPeriodRange("week", month.endKey).endKey;

  const inMonth = [...expenseByDay].filter(
    ([dateKey]) => dateKey >= month.startKey && dateKey <= month.endKey,
  );
  const levels = quartileLevels(inMonth.map(([, cents]) => cents));

  const weeks: CalendarWeek[] = [];
  for (let key = gridStart; key <= gridEnd; key = addDaysToKey(key, 1)) {
    if (weeks.length === 0 || weeks.at(-1)!.length === 7) weeks.push([]);
    const week = weeks.at(-1)!;

    if (key < month.startKey || key > month.endKey) {
      week.push(null);
      continue;
    }
    const expenseCents = expenseByDay.get(key) ?? 0;
    week.push({
      dateKey: key,
      day: Number(key.slice(8, 10)),
      expenseCents,
      level: levels.get(expenseCents) ?? 0,
      isToday: key === today,
    });
  }
  return weeks;
}

/**
 * O que o leitor de tela ouve num dia: "quarta-feira, 9 de dezembro, hoje:
 * R$ 85,90 em gastos". Com o botão de olho ativo, o valor não aparece.
 */
export function calendarDayLabel(day: CalendarDay, hidden: boolean): string {
  const date = `${formatLongDay(day.dateKey)}${day.isToday ? ", hoje" : ""}`;
  if (day.expenseCents <= 0) return `${date}: sem gastos`;
  if (hidden) return `${date}: gastos com valor oculto`;
  return `${date}: ${formatBRL(day.expenseCents)} em gastos`;
}
