import { formatRelativeDay } from "@/lib/dates";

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

/** `"hoje"`, `"ontem"` ou `"em 10 de dez"`. */
function relativeDay(date: Date, now: Date): string {
  const label = formatRelativeDay(date, now);
  if (label === "Hoje" || label === "Ontem") return label.toLowerCase();
  return `em ${label}`;
}
