import {
  addDaysToKey,
  addMonthsToKey,
  addYearsToKey,
  formatDayMonthNumeric,
  formatMonthYearShort,
  formatWeekday,
} from "@/lib/dates";
import type { RecurringFrequency } from "@/lib/db/schema/recurring";

/**
 * Cálculo das ocorrências de uma regra recorrente (SPEC §4, §8). Tudo com
 * dias `yyyy-mm-dd` de São Paulo, sem banco: roda no servidor (geração) e no
 * cliente (confirmação antes de salvar).
 */

/** O que define quando uma regra se repete. */
export type RecurringSchedule = {
  frequency: RecurringFrequency;
  /** Âncora: dia da semana, dia do mês ou dia/mês. */
  startDate: string;
  endDate: string | null;
};

/** Regra como a geração precisa: o calendário e o estado. */
export type RecurringState = RecurringSchedule & {
  active: boolean;
  lastGeneratedOn: string | null;
};

/**
 * Ocorrência de número `index` (0 = a data de início). Sempre calculada a
 * partir da âncora, nunca da ocorrência anterior: uma regra do dia 31 cai em
 * 28/02 e volta para 31/03, em vez de ficar presa no 28.
 */
export function occurrenceAt(
  schedule: RecurringSchedule,
  index: number,
): string {
  switch (schedule.frequency) {
    case "weekly":
      return addDaysToKey(schedule.startDate, 7 * index);
    case "monthly":
      return addMonthsToKey(schedule.startDate, index);
    case "yearly":
      return addYearsToKey(schedule.startDate, index);
  }
}

/**
 * Ocorrências até `until` (inclusive), depois de `after` (exclusive),
 * respeitando a data de fim da regra. Em ordem crescente.
 */
export function listOccurrences(
  schedule: RecurringSchedule,
  { after = null, until }: { after?: string | null; until: string },
): string[] {
  const last =
    schedule.endDate !== null && schedule.endDate < until
      ? schedule.endDate
      : until;

  const dates: string[] = [];
  for (let index = 0; ; index++) {
    const date = occurrenceAt(schedule, index);
    if (date > last) break;
    if (after === null || date > after) dates.push(date);
  }
  return dates;
}

/** Primeira ocorrência depois de `after` (exclusive); `null` se a regra acabou. */
export function nextOccurrence(
  schedule: RecurringSchedule,
  after: string,
): string | null {
  for (let index = 0; ; index++) {
    const date = occurrenceAt(schedule, index);
    if (schedule.endDate !== null && date > schedule.endDate) return null;
    if (date > after) return date;
  }
}

/**
 * Ocorrências que a geração cria agora: as de uma regra ativa, depois da
 * última já gerada e até `until`. Editar a regra não muda o
 * `lastGeneratedOn`, então nada do que já foi gerado volta (SPEC §8, §11).
 */
export function dueOccurrences(rule: RecurringState, until: string): string[] {
  if (!rule.active) return [];
  return listOccurrences(rule, { after: rule.lastGeneratedOn, until });
}

/**
 * `lastGeneratedOn` ao reativar uma regra pausada: o período pausado não é
 * gerado, a regra volta a valer de hoje (inclusive) em diante.
 */
export function lastGeneratedOnOnResume(
  current: string | null,
  today: string,
): string {
  const yesterday = addDaysToKey(today, -1);
  return current !== null && current > yesterday ? current : yesterday;
}

/** Acima de quantos lançamentos criados de uma vez o app pede confirmação. */
export const BACKFILL_CONFIRM_THRESHOLD = 3;

/** Se salvar a regra vai criar lançamentos demais de uma vez. */
export function needsBackfillConfirmation(dates: string[]): boolean {
  return dates.length > BACKFILL_CONFIRM_THRESHOLD;
}

/**
 * Pergunta antes de criar muitos lançamentos de uma vez (protege contra uma
 * data de início digitada errada): "Isso vai criar 14 lançamentos, de
 * mar/2026 a dez/2026. Confirmar?".
 */
export function backfillConfirmMessage(dates: string[]): string {
  const first = formatMonthYearShort(dates[0]);
  const last = formatMonthYearShort(dates[dates.length - 1]);
  const count = new Intl.NumberFormat("pt-BR").format(dates.length);
  const noun = dates.length === 1 ? "lançamento" : "lançamentos";
  const span = first === last ? `em ${first}` : `de ${first} a ${last}`;
  return `Isso vai criar ${count} ${noun}, ${span}. Confirmar?`;
}

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  weekly: "Semanal",
  monthly: "Mensal",
  yearly: "Anual",
};

/** "Semanal · quarta-feira", "Mensal · dia 10", "Anual · 05/03". */
export function describeSchedule(schedule: RecurringSchedule): string {
  const label = FREQUENCY_LABELS[schedule.frequency];
  switch (schedule.frequency) {
    case "weekly":
      return `${label} · ${formatWeekday(schedule.startDate)}`;
    case "monthly":
      return `${label} · dia ${Number(schedule.startDate.slice(8, 10))}`;
    case "yearly":
      return `${label} · ${formatDayMonthNumeric(schedule.startDate)}`;
  }
}

/**
 * Como a regra se repete, para mostrar no formulário, com o aviso do fim de
 * mês nos dias 29 a 31 e do 29/02.
 */
export function scheduleHint({
  frequency,
  startDate,
}: Pick<RecurringSchedule, "frequency" | "startDate">): string {
  const label = describeSchedule({ frequency, startDate, endDate: null });
  if (frequency === "monthly" && Number(startDate.slice(8, 10)) >= 29) {
    return `${label}. Nos meses mais curtos, no último dia.`;
  }
  if (frequency === "yearly" && startDate.slice(5) === "02-29") {
    return `${label}. Fora dos anos bissextos, em 28/02.`;
  }
  return `${label}.`;
}

/**
 * Linha de status na lista de regras: "Mensal · dia 10 · próxima 10/01",
 * "Pausada · Mensal · dia 10" ou "Encerrada · Mensal · dia 10". A próxima é
 * a primeira a partir de hoje que ainda não foi gerada.
 */
export function ruleStatusLabel(rule: RecurringState, today: string): string {
  const schedule = describeSchedule(rule);
  if (!rule.active) return `Pausada · ${schedule}`;

  const yesterday = addDaysToKey(today, -1);
  const after =
    rule.lastGeneratedOn !== null && rule.lastGeneratedOn > yesterday
      ? rule.lastGeneratedOn
      : yesterday;
  const next = nextOccurrence(rule, after);
  if (next === null) return `Encerrada · ${schedule}`;

  const withYear = next.slice(0, 4) !== today.slice(0, 4);
  return `${schedule} · próxima ${formatDayMonthNumeric(next, withYear)}`;
}
