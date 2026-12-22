import {
  formatRelativeDateTime,
  formatRelativeDay,
  rangeLengthInDays,
  toDateKey,
} from "@/lib/dates";

/** Dias de calendário, em São Paulo, em que o aviso de bloqueio aparece. */
export const API_TOKEN_BLOCKED_ALERT_DAYS = 7;

/** `"Criado hoje · nunca usado"`, `"Criado em 10 de dez · usado ontem"`. */
export function apiTokenUsageLabel(
  token: { createdAt: Date; lastUsedAt: Date | null },
  now: Date = new Date(),
): string {
  const created = `Criado ${relativeDay(token.createdAt, now)}`;
  const used = token.lastUsedAt
    ? `usado ${relativeDay(token.lastUsedAt, now)}`
    : "nunca usado";
  return `${created} · ${used}`;
}

/**
 * Aviso de bloqueio pelo rate limit (#85), se o último foi há menos de
 * `API_TOKEN_BLOCKED_ALERT_DAYS` dias de calendário em São Paulo: bloqueado
 * no dia 10, aparece até o dia 16. Senão `null`.
 *
 * `"Bloqueado pelo limite hoje às 14:32. Se não foi você, revogue o token."`
 */
export function apiTokenBlockedLabel(
  rateLimitedAt: Date | null,
  now: Date = new Date(),
): string | null {
  if (!rateLimitedAt) return null;
  const days =
    rangeLengthInDays({
      startKey: toDateKey(rateLimitedAt),
      endKey: toDateKey(now),
    }) - 1;
  if (days >= API_TOKEN_BLOCKED_ALERT_DAYS) return null;

  const when = formatRelativeDateTime(rateLimitedAt, now);
  const relative = /^(Hoje|Ontem) /.test(when)
    ? when.charAt(0).toLowerCase() + when.slice(1)
    : `em ${when}`;
  return `Bloqueado pelo limite ${relative}. Se não foi você, revogue o token.`;
}

/** `"hoje"`, `"ontem"` ou `"em 10 de dez"`. */
function relativeDay(date: Date, now: Date): string {
  const label = formatRelativeDay(date, now);
  if (label === "Hoje" || label === "Ontem") return label.toLowerCase();
  return `em ${label}`;
}
