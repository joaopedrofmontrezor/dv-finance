import { describe, expect, it } from "vitest";

import {
  parseShortcutAlertDismissed,
  serializeShortcutAlertDismissed,
  SHORTCUT_ALERT_SNOOZE_MS,
  shortcutStaleDays,
  shortcutStaleMessage,
} from "./stale";

// 17/12/2026, 10:00 em São Paulo (UTC−3).
const NOW = new Date("2026-12-17T13:00:00Z");

function staleDays(lastCreatedAt: string | null, dismissedAt?: Date) {
  return shortcutStaleDays({
    lastCreatedAt: lastCreatedAt ? new Date(lastCreatedAt) : null,
    dismissedAt: dismissedAt ?? null,
    now: NOW,
  });
}

describe("shortcutStaleDays", () => {
  it("sem nenhuma compra recebida, não avisa", () => {
    expect(staleDays(null)).toBeNull();
  });

  it("com compra há menos de 7 dias, não avisa", () => {
    expect(staleDays("2026-12-17T12:00:00Z")).toBeNull();
    // 11/12, 23:59 em São Paulo: 6 dias.
    expect(staleDays("2026-12-12T02:59:00Z")).toBeNull();
  });

  it("a partir de 7 dias de calendário, avisa com a quantidade", () => {
    // 10/12, 00:00 em São Paulo.
    expect(staleDays("2026-12-10T03:00:00Z")).toBe(7);
    // 10/12, 23:59 em São Paulo: ainda 7, a hora não importa.
    expect(staleDays("2026-12-11T02:59:00Z")).toBe(7);
    expect(staleDays("2026-12-08T15:00:00Z")).toBe(9);
    expect(staleDays("2026-10-01T15:00:00Z")).toBe(77);
  });

  it("conta os dias no fuso de São Paulo, não em UTC", () => {
    // 11/12, 01:00 em UTC, mas ainda 10/12 em São Paulo: 7 dias.
    expect(staleDays("2026-12-11T01:00:00Z")).toBe(7);
  });

  it("dispensado há menos de 7 dias, não avisa", () => {
    const dismissedAt = new Date(NOW.getTime() - SHORTCUT_ALERT_SNOOZE_MS + 1);
    expect(staleDays("2026-12-01T15:00:00Z", dismissedAt)).toBeNull();
  });

  it("dispensado há 7 dias ou mais, volta a avisar", () => {
    const dismissedAt = new Date(NOW.getTime() - SHORTCUT_ALERT_SNOOZE_MS);
    expect(staleDays("2026-12-01T15:00:00Z", dismissedAt)).toBe(16);
  });

  it("dispensa com data no futuro só vale até o prazo normal", () => {
    expect(
      staleDays("2026-12-01T15:00:00Z", new Date(NOW.getTime() + 60_000)),
    ).toBeNull();
    expect(
      staleDays(
        "2026-12-01T15:00:00Z",
        new Date(NOW.getTime() + SHORTCUT_ALERT_SNOOZE_MS),
      ),
    ).toBe(16);
  });

  it("dispensa não importa quando não há aviso", () => {
    expect(staleDays("2026-12-16T15:00:00Z", NOW)).toBeNull();
  });
});

describe("shortcutStaleMessage", () => {
  it("diz há quantos dias não chega compra", () => {
    expect(shortcutStaleMessage(9)).toBe(
      "Nenhuma compra do Apple Pay há 9 dias",
    );
  });
});

describe("cookie da dispensa", () => {
  it("guarda e lê o momento da dispensa", () => {
    const value = serializeShortcutAlertDismissed(NOW);
    expect(value).toBe(String(NOW.getTime()));
    expect(parseShortcutAlertDismissed(value)).toEqual(NOW);
  });

  it("ausente ou inválido conta como não dispensado", () => {
    expect(parseShortcutAlertDismissed(undefined)).toBeNull();
    expect(parseShortcutAlertDismissed("")).toBeNull();
    expect(parseShortcutAlertDismissed("abc")).toBeNull();
    expect(parseShortcutAlertDismissed("-1")).toBeNull();
    expect(parseShortcutAlertDismissed("1.5")).toBeNull();
    expect(parseShortcutAlertDismissed("1".repeat(16))).toBeNull();
  });
});
