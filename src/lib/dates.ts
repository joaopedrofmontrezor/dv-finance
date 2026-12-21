import { TZDate, tz } from "@date-fns/tz";
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isValid,
  parse,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
} from "date-fns";
// Só o pt-BR: `date-fns/locale` carrega todos os idiomas (centenas de arquivos).
import { ptBR } from "date-fns/locale/pt-BR";

/**
 * Toda lógica de data do app (SPEC §3.2). O fuso de referência é o de São
 * Paulo, mesmo quando o código roda em UTC (Vercel, cron).
 *
 * Um "dia" circula como texto `yyyy-mm-dd` (o mesmo formato do
 * `<input type="date">`), sempre no fuso de São Paulo.
 */
export const APP_TIME_ZONE = "America/Sao_Paulo";

const inAppTz = tz(APP_TIME_ZONE);

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** Hora gravada nos lançamentos de outros dias, quando só a data é informada. */
const DEFAULT_HOUR = 12;

/** Dia em São Paulo de um instante: `2026-12-11T02:00Z` → `"2026-12-10"`. */
export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd", { in: inAppTz });
}

/** Hoje em São Paulo, como `yyyy-mm-dd`. */
export function todayKey(now: Date = new Date()): string {
  return toDateKey(now);
}

/** Ontem em São Paulo, como `yyyy-mm-dd`. */
export function yesterdayKey(now: Date = new Date()): string {
  return toDateKey(subDays(now, 1, { in: inAppTz }));
}

/** Se o texto é uma data `yyyy-mm-dd` que existe (rejeita `2026-02-30`). */
export function isValidDateKey(value: string): boolean {
  if (!DATE_KEY.test(value)) return false;
  const parsed = parse(value, "yyyy-MM-dd", new Date());
  return isValid(parsed) && format(parsed, "yyyy-MM-dd") === value;
}

/**
 * Instante gravado num lançamento a partir do dia escolhido no formulário:
 * hoje vira o momento atual; outro dia vira 12:00 de São Paulo.
 */
export function dateKeyToOccurredAt(
  dateKey: string,
  now: Date = new Date(),
): Date {
  if (!isValidDateKey(dateKey)) {
    throw new RangeError(`Data inválida: ${dateKey}`);
  }
  if (dateKey === todayKey(now)) return now;

  const [year, month, day] = dateKey.split("-").map(Number);
  const noon = new TZDate(year, month - 1, day, DEFAULT_HOUR, APP_TIME_ZONE);
  return new Date(noon.getTime());
}

/**
 * Data curta para listas: "Hoje", "Ontem", "10 de dez" ou, em outro ano,
 * "10 de dez de 2025".
 */
export function formatRelativeDay(date: Date, now: Date = new Date()): string {
  const key = toDateKey(date);
  if (key === todayKey(now)) return "Hoje";
  if (key === yesterdayKey(now)) return "Ontem";

  const sameYear = key.slice(0, 4) === todayKey(now).slice(0, 4);
  return format(date, sameYear ? "d 'de' MMM" : "d 'de' MMM 'de' yyyy", {
    in: inAppTz,
    locale: ptBR,
  });
}

/**
 * Dia e hora de São Paulo, para "quando chegou": "Hoje às 14:30",
 * "Ontem às 09:05", "10 de dez às 18:00".
 */
export function formatRelativeDateTime(
  date: Date,
  now: Date = new Date(),
): string {
  const time = format(date, "HH:mm", { in: inAppTz });
  return `${formatRelativeDay(date, now)} às ${time}`;
}

/** Um dia `yyyy-mm-dd` curto, com o dia da semana: `"2026-12-10"` → `"qui, 10/12/2026"`. */
export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return format(new Date(year, month - 1, day), "EEEEEE, dd/MM/yyyy", {
    locale: ptBR,
  });
}

// ---------------------------------------------------------------------------
// Períodos (extrato, relatórios)
// ---------------------------------------------------------------------------

/** Períodos com tamanho fixo, navegáveis com as setas ‹ ›. */
export const PERIODS = ["day", "week", "month", "year"] as const;
export type Period = (typeof PERIODS)[number];

/** Intervalo de dias `yyyy-mm-dd` em São Paulo, com as duas pontas incluídas. */
export type DateRange = { startKey: string; endKey: string };

/** A semana começa na segunda (SPEC §3.2). */
const WEEK_OPTIONS = { weekStartsOn: 1, in: inAppTz } as const;

/**
 * Dia `yyyy-mm-dd` como instante às 12:00 de São Paulo: longe da meia-noite,
 * as contas de calendário nunca escorregam para o dia vizinho.
 */
function keyToNoon(dateKey: string): TZDate {
  if (!isValidDateKey(dateKey)) {
    throw new RangeError(`Data inválida: ${dateKey}`);
  }
  const [year, month, day] = dateKey.split("-").map(Number);
  return new TZDate(year, month - 1, day, DEFAULT_HOUR, APP_TIME_ZONE);
}

/** Soma (ou subtrai) dias a um dia `yyyy-mm-dd`. */
export function addDaysToKey(dateKey: string, amount: number): string {
  return toDateKey(addDays(keyToNoon(dateKey), amount, { in: inAppTz }));
}

/**
 * Soma meses a um dia `yyyy-mm-dd`. Dia que não existe no mês de chegada cai
 * no último dia dele: `2026-01-31` + 1 → `2026-02-28`.
 */
export function addMonthsToKey(dateKey: string, amount: number): string {
  return toDateKey(addMonths(keyToNoon(dateKey), amount, { in: inAppTz }));
}

/** Soma anos a um dia `yyyy-mm-dd`. 29/02 em ano não bissexto vira 28/02. */
export function addYearsToKey(dateKey: string, amount: number): string {
  return toDateKey(addYears(keyToNoon(dateKey), amount, { in: inAppTz }));
}

/** 12:00 de São Paulo de um dia `yyyy-mm-dd`, como instante. */
export function dateKeyToNoon(dateKey: string): Date {
  return new Date(keyToNoon(dateKey).getTime());
}

/** Mês e ano curtos: `"2026-03-10"` → `"mar/2026"`. */
export function formatMonthYearShort(dateKey: string): string {
  return format(keyToNoon(dateKey), "MMM/yyyy", {
    in: inAppTz,
    locale: ptBR,
  });
}

/** Mês abreviado: `"2026-03-10"` → `"mar"`; com `withYear`, `"mar/26"`. */
export function formatMonthShort(dateKey: string, withYear = false): string {
  return format(keyToNoon(dateKey), withYear ? "MMM/yy" : "MMM", {
    in: inAppTz,
    locale: ptBR,
  });
}

/** Dia da semana por extenso: `"2026-12-09"` → `"quarta-feira"`. */
export function formatWeekday(dateKey: string): string {
  return format(keyToNoon(dateKey), "EEEE", { in: inAppTz, locale: ptBR });
}

/** Dia por extenso, para leitores de tela: `"2026-12-09"` → `"quarta-feira, 9 de dezembro"`. */
export function formatLongDay(dateKey: string): string {
  return format(keyToNoon(dateKey), "EEEE, d 'de' MMMM", {
    in: inAppTz,
    locale: ptBR,
  });
}

/** Dia e mês: `"2026-03-05"` → `"05/03"`; com `withYear`, `"05/03/2026"`. */
export function formatDayMonthNumeric(
  dateKey: string,
  withYear = false,
): string {
  const [year, month, day] = dateKey.split("-");
  return withYear ? `${day}/${month}/${year}` : `${day}/${month}`;
}

/**
 * Dia, semana (segunda a domingo), mês ou ano que contém `refKey`.
 * `getPeriodRange("week", "2026-12-10")` → `2026-12-07` a `2026-12-13`.
 */
export function getPeriodRange(period: Period, refKey: string): DateRange {
  const ref = keyToNoon(refKey);
  const options = { in: inAppTz };

  switch (period) {
    case "day":
      return { startKey: refKey, endKey: refKey };
    case "week":
      return {
        startKey: toDateKey(startOfWeek(ref, WEEK_OPTIONS)),
        endKey: toDateKey(endOfWeek(ref, WEEK_OPTIONS)),
      };
    case "month":
      return {
        startKey: toDateKey(startOfMonth(ref, options)),
        endKey: toDateKey(endOfMonth(ref, options)),
      };
    case "year":
      return {
        startKey: toDateKey(startOfYear(ref, options)),
        endKey: toDateKey(endOfYear(ref, options)),
      };
  }
}

/**
 * Período anterior (`-1`) ou seguinte (`1`): devolve o primeiro dia dele.
 * Mês a partir de 31/01 vai para fevereiro, nunca pula para março.
 */
export function shiftPeriod(
  period: Period,
  refKey: string,
  direction: 1 | -1,
): string {
  const { startKey } = getPeriodRange(period, refKey);
  const start = keyToNoon(startKey);
  const options = { in: inAppTz };
  const shifted = {
    day: () => addDays(start, direction, options),
    week: () => addWeeks(start, direction, options),
    month: () => addMonths(start, direction, options),
    year: () => addYears(start, direction, options),
  }[period]();
  return toDateKey(shifted);
}

/** Do dia 1 do mês até o próprio dia: `"2026-12-10"` → `2026-12-01` a `2026-12-10`. */
export function monthToDateRange(dateKey: string): DateRange {
  return {
    startKey: getPeriodRange("month", dateKey).startKey,
    endKey: dateKey,
  };
}

/**
 * Dias que faltam no mês, **contando o próprio dia** (SPEC §6, média diária
 * das metas): `"2026-12-17"` → `15`; no último dia do mês, `1`.
 */
export function daysLeftInMonth(dateKey: string): number {
  return rangeLengthInDays({
    startKey: dateKey,
    endKey: getPeriodRange("month", dateKey).endKey,
  });
}

/**
 * "Mesmo período do mês anterior" (SPEC §6): do dia 1 até o mesmo dia do mês
 * anterior. Nos dias 29 a 31, se o mês anterior for mais curto, vai até o
 * último dia dele: em 31/03, compara com 01/02–28/02.
 */
export function samePeriodLastMonth(dateKey: string): DateRange {
  return monthToDateRange(addMonthsToKey(dateKey, -1));
}

/** Intervalo escolhido à mão; pontas trocadas são desinvertidas. */
export function getCustomRange(fromKey: string, toKey: string): DateRange {
  keyToNoon(fromKey);
  keyToNoon(toKey);
  return fromKey <= toKey
    ? { startKey: fromKey, endKey: toKey }
    : { startKey: toKey, endKey: fromKey };
}

/** Quantidade de dias do intervalo, contando as duas pontas. */
export function rangeLengthInDays(range: DateRange): number {
  return (
    differenceInCalendarDays(
      keyToNoon(range.endKey),
      keyToNoon(range.startKey),
      {
        in: inAppTz,
      },
    ) + 1
  );
}

/**
 * Intervalo personalizado anterior ou seguinte, com o mesmo número de dias:
 * 01–10/12 › 11–20/12.
 */
export function shiftRange(range: DateRange, direction: 1 | -1): DateRange {
  const days = rangeLengthInDays(range) * direction;
  return {
    startKey: addDaysToKey(range.startKey, days),
    endKey: addDaysToKey(range.endKey, days),
  };
}

export function isDateKeyInRange(dateKey: string, range: DateRange): boolean {
  return dateKey >= range.startKey && dateKey <= range.endKey;
}

/** Começo de um dia em São Paulo (00:00), como instante. */
export function startOfDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  if (!isValidDateKey(dateKey)) {
    throw new RangeError(`Data inválida: ${dateKey}`);
  }
  return new Date(new TZDate(year, month - 1, day, APP_TIME_ZONE).getTime());
}

/**
 * Instantes para consultar o banco: `start` incluído e `end` excluído (00:00
 * de São Paulo do dia seguinte ao último).
 */
export function rangeToInstants(range: DateRange): { start: Date; end: Date } {
  return {
    start: startOfDateKey(range.startKey),
    end: startOfDateKey(addDaysToKey(range.endKey, 1)),
  };
}

/** `"2026-12-10"` → `"10 de dez"`, com o ano quando pedido. */
function formatDayMonth(dateKey: string, withYear: boolean): string {
  return format(
    keyToNoon(dateKey),
    withYear ? "d 'de' MMM 'de' yyyy" : "d 'de' MMM",
    { in: inAppTz, locale: ptBR },
  );
}

/**
 * Dia e mês curtos: `"2026-11-10"` → `"10 de nov"`; fora do ano atual,
 * `"10 de dez de 2025"`.
 */
export function formatShortDay(
  dateKey: string,
  now: Date = new Date(),
): string {
  return formatDayMonth(
    dateKey,
    dateKey.slice(0, 4) !== todayKey(now).slice(0, 4),
  );
}

/**
 * Título de um dia na lista do extrato: "Hoje", "Ontem", "qua, 10 de dez" ou,
 * em outro ano, "qua, 10 de dez de 2025".
 */
export function formatDayHeading(
  dateKey: string,
  now: Date = new Date(),
): string {
  const today = todayKey(now);
  if (dateKey === today) return "Hoje";
  if (dateKey === yesterdayKey(now)) return "Ontem";

  const weekday = format(keyToNoon(dateKey), "EEEEEE", {
    in: inAppTz,
    locale: ptBR,
  });
  const sameYear = dateKey.slice(0, 4) === today.slice(0, 4);
  return `${weekday}, ${formatDayMonth(dateKey, !sameYear)}`;
}

/**
 * Intervalo por extenso, sem repetir mês e ano: "8 a 14 de dez",
 * "29 de set a 5 de out", "29 de dez de 2025 a 4 de jan de 2026". O ano só
 * aparece fora do ano atual.
 */
export function formatRangeLabel(
  range: DateRange,
  now: Date = new Date(),
): string {
  const { startKey, endKey } = range;
  const currentYear = todayKey(now).slice(0, 4);
  const startYear = startKey.slice(0, 4);
  const endYear = endKey.slice(0, 4);

  if (startKey === endKey)
    return formatDayMonth(startKey, startYear !== currentYear);

  if (startYear !== endYear) {
    return `${formatDayMonth(startKey, true)} a ${formatDayMonth(endKey, true)}`;
  }

  const withYear = endYear !== currentYear;
  const end = formatDayMonth(endKey, withYear);
  const start =
    startKey.slice(0, 7) === endKey.slice(0, 7)
      ? String(Number(startKey.slice(8, 10)))
      : formatDayMonth(startKey, false);
  return `${start} a ${end}`;
}

/**
 * Rótulo do seletor de período: "Hoje", "8 a 14 de dez", "Dezembro de 2026",
 * "2026".
 */
export function formatPeriodLabel(
  period: Period,
  refKey: string,
  now: Date = new Date(),
): string {
  const range = getPeriodRange(period, refKey);
  switch (period) {
    case "day":
      return formatDayHeading(range.startKey, now);
    case "week":
      return formatRangeLabel(range, now);
    case "month": {
      const label = format(keyToNoon(range.startKey), "MMMM 'de' yyyy", {
        in: inAppTz,
        locale: ptBR,
      });
      return label.charAt(0).toUpperCase() + label.slice(1);
    }
    case "year":
      return range.startKey.slice(0, 4);
  }
}
