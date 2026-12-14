import { describe, expect, it } from "vitest";

import {
  dailyBalances,
  type DayTypeTotal,
  groupByDay,
  summarizeTotals,
} from "./statement";

const totals: DayTypeTotal[] = [
  { dateKey: "2026-12-10", type: "expense", totalCents: 5_000 },
  { dateKey: "2026-12-10", type: "income", totalCents: 20_000 },
  { dateKey: "2026-12-09", type: "expense", totalCents: 2_590 },
];

describe("summarizeTotals", () => {
  it("soma entradas e saídas e calcula o saldo", () => {
    expect(summarizeTotals(totals)).toEqual({
      incomeCents: 20_000,
      expenseCents: 7_590,
      balanceCents: 12_410,
    });
  });

  it("período vazio dá zero", () => {
    expect(summarizeTotals([])).toEqual({
      incomeCents: 0,
      expenseCents: 0,
      balanceCents: 0,
    });
  });

  it("saldo negativo", () => {
    expect(
      summarizeTotals([
        { dateKey: "2026-12-10", type: "expense", totalCents: 100 },
      ]).balanceCents,
    ).toBe(-100);
  });
});

describe("dailyBalances", () => {
  it("saldo de cada dia: entradas − saídas", () => {
    expect(dailyBalances(totals)).toEqual(
      new Map([
        ["2026-12-10", 15_000],
        ["2026-12-09", -2_590],
      ]),
    );
  });
});

describe("groupByDay", () => {
  it("agrupa pelo dia de São Paulo, mantendo a ordem", () => {
    const items = [
      { id: "a", occurredAt: new Date("2026-12-10T20:00:00Z") },
      // 23:30 de 09/12 em São Paulo, já 10/12 em UTC.
      { id: "b", occurredAt: new Date("2026-12-10T02:30:00Z") },
      { id: "c", occurredAt: new Date("2026-12-09T15:00:00Z") },
    ];

    const days = groupByDay(items, totals);
    expect(days.map((day) => day.dateKey)).toEqual([
      "2026-12-10",
      "2026-12-09",
    ]);
    expect(days[0].items.map((item) => item.id)).toEqual(["a"]);
    expect(days[1].items.map((item) => item.id)).toEqual(["b", "c"]);
  });

  it("o saldo do dia vem dos totais, mesmo com a lista cortada", () => {
    // Só um dos lançamentos de 10/12 foi carregado.
    const days = groupByDay(
      [{ occurredAt: new Date("2026-12-10T20:00:00Z") }],
      totals,
    );
    expect(days[0].balanceCents).toBe(15_000);
  });

  it("lista vazia não tem dias", () => {
    expect(groupByDay([], totals)).toEqual([]);
  });
});
