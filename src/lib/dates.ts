import { TZDate, tz } from "@date-fns/tz";
import { format, isValid, parse, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";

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

/** Um dia `yyyy-mm-dd` curto, com o dia da semana: `"2026-12-10"` → `"qui, 10/12/2026"`. */
export function formatDateKey(dateKey: string): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return format(new Date(year, month - 1, day), "EEEEEE, dd/MM/yyyy", {
    locale: ptBR,
  });
}
