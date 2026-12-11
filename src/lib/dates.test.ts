import { describe, expect, it } from "vitest";

import {
  dateKeyToOccurredAt,
  formatDateKey,
  formatRelativeDay,
  isValidDateKey,
  toDateKey,
  todayKey,
  yesterdayKey,
} from "./dates";

describe("toDateKey", () => {
  it("usa o dia de São Paulo, não o de UTC", () => {
    // 02:00 UTC do dia 11 = 23:00 do dia 10 em São Paulo.
    expect(toDateKey(new Date("2026-12-11T02:00:00Z"))).toBe("2026-12-10");
    expect(toDateKey(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-11");
  });
});

describe("todayKey / yesterdayKey", () => {
  it("calcula hoje e ontem no fuso de São Paulo", () => {
    const now = new Date("2026-12-11T02:30:00Z"); // 23:30 de 10/12 em SP
    expect(todayKey(now)).toBe("2026-12-10");
    expect(yesterdayKey(now)).toBe("2026-12-09");
  });

  it("vira o mês e o ano", () => {
    const now = new Date("2027-01-01T15:00:00Z");
    expect(todayKey(now)).toBe("2027-01-01");
    expect(yesterdayKey(now)).toBe("2026-12-31");
  });
});

describe("isValidDateKey", () => {
  it.each(["2026-12-10", "2024-02-29", "2026-01-01"])("aceita %s", (key) => {
    expect(isValidDateKey(key)).toBe(true);
  });

  it.each([
    "",
    "2026-02-30",
    "2025-02-29",
    "2026-13-01",
    "2026-12-1",
    "10/12/2026",
    "2026-12-10T00:00",
  ])("rejeita %j", (key) => {
    expect(isValidDateKey(key)).toBe(false);
  });
});

describe("dateKeyToOccurredAt", () => {
  const now = new Date("2026-12-11T13:45:10Z"); // 10:45 de 11/12 em SP

  it("hoje vira o momento atual", () => {
    expect(dateKeyToOccurredAt("2026-12-11", now)).toEqual(now);
  });

  it("outro dia vira 12:00 de São Paulo", () => {
    expect(dateKeyToOccurredAt("2026-12-10", now).toISOString()).toBe(
      "2026-12-10T15:00:00.000Z",
    );
    expect(dateKeyToOccurredAt("2026-12-20", now).toISOString()).toBe(
      "2026-12-20T15:00:00.000Z",
    );
  });

  it("o dia gravado volta como o mesmo dia", () => {
    for (const key of ["2026-01-01", "2026-06-15", "2026-12-31"]) {
      expect(toDateKey(dateKeyToOccurredAt(key, now))).toBe(key);
    }
  });

  it("'hoje' segue o fuso de São Paulo perto da meia-noite UTC", () => {
    const lateNight = new Date("2026-12-11T02:30:00Z"); // 23:30 de 10/12 em SP
    expect(dateKeyToOccurredAt("2026-12-10", lateNight)).toEqual(lateNight);
  });

  it("rejeita data inválida", () => {
    expect(() => dateKeyToOccurredAt("2026-02-30", now)).toThrow(RangeError);
  });
});

describe("formatRelativeDay", () => {
  const now = new Date("2026-12-11T13:00:00Z");

  it("mostra Hoje e Ontem", () => {
    expect(formatRelativeDay(new Date("2026-12-11T02:59:00Z"), now)).toBe(
      "Ontem",
    );
    expect(formatRelativeDay(new Date("2026-12-11T03:00:00Z"), now)).toBe(
      "Hoje",
    );
  });

  it("mostra dia e mês no mesmo ano", () => {
    expect(formatRelativeDay(new Date("2026-03-05T15:00:00Z"), now)).toBe(
      "5 de mar",
    );
  });

  it("inclui o ano em outro ano", () => {
    expect(formatRelativeDay(new Date("2025-12-05T15:00:00Z"), now)).toBe(
      "5 de dez de 2025",
    );
  });
});

describe("formatDateKey", () => {
  it("escreve o dia curto, com o dia da semana", () => {
    expect(formatDateKey("2026-12-10")).toBe("qui, 10/12/2026");
  });
});
