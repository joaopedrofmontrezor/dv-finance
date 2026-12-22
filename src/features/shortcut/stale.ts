import { rangeLengthInDays, toDateKey } from "@/lib/dates";

/**
 * Aviso de Atalho parado na Início (#81): se nenhuma compra do Apple Pay chega
 * há `SHORTCUT_STALE_DAYS` dias, o iPhone pode estar sem internet, o Atalho
 * desativado ou o token revogado. Dispensar adia o aviso pelo mesmo prazo,
 * num cookie (vale por aparelho, como o botão de olho).
 */

/** Dias de calendário, em São Paulo, sem compra até o aviso aparecer. */
export const SHORTCUT_STALE_DAYS = 7;

/** Por quanto tempo o aviso some depois de dispensado. */
export const SHORTCUT_ALERT_SNOOZE_MS =
  SHORTCUT_STALE_DAYS * 24 * 60 * 60 * 1000;

export const SHORTCUT_ALERT_DISMISSED_COOKIE = "dv-shortcut-alert-dismissed";

/**
 * Dias sem compra do Apple Pay, se o aviso deve aparecer; senão `null`.
 *
 * - Sem nenhuma compra recebida (`lastCreatedAt` nulo), o Atalho nunca foi
 *   configurado: sem aviso.
 * - Os dias são de calendário em São Paulo: compra no dia 10 e hoje dia 17
 *   são 7 dias, qualquer que seja a hora.
 * - Dispensado há menos de `SHORTCUT_ALERT_SNOOZE_MS`, não aparece.
 */
export function shortcutStaleDays({
  lastCreatedAt,
  dismissedAt,
  now,
}: {
  lastCreatedAt: Date | null;
  dismissedAt: Date | null;
  now: Date;
}): number | null {
  if (!lastCreatedAt) return null;

  const days =
    rangeLengthInDays({
      startKey: toDateKey(lastCreatedAt),
      endKey: toDateKey(now),
    }) - 1;
  if (days < SHORTCUT_STALE_DAYS) return null;

  if (dismissedAt) {
    const elapsed = now.getTime() - dismissedAt.getTime();
    // Dispensa "no futuro" (relógio do servidor mudou) também vale, mas só
    // até o prazo normal.
    if (Math.abs(elapsed) < SHORTCUT_ALERT_SNOOZE_MS) return null;
  }

  return days;
}

/** Texto do aviso: "Nenhuma compra do Apple Pay há 9 dias". */
export function shortcutStaleMessage(days: number): string {
  return `Nenhuma compra do Apple Pay há ${days} dias`;
}

/**
 * Momento da dispensa guardado no cookie (milissegundos desde 1970). Ausente
 * ou inválido conta como não dispensado.
 */
export function parseShortcutAlertDismissed(
  value: string | undefined,
): Date | null {
  if (!value || !/^\d{1,15}$/.test(value)) return null;
  return new Date(Number(value));
}

/** Valor do cookie para o momento da dispensa. */
export function serializeShortcutAlertDismissed(dismissedAt: Date): string {
  return String(dismissedAt.getTime());
}
