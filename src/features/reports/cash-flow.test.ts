import { describe, expect, it } from "vitest";

import type { DayTypeTotal } from "@/features/transactions/statement";

import {
  buildDailySeries,
  buildMonthlySeries,
  cashFlowHref,
  cashFlowLabel,
  cashFlowRange,
  type CashFlowState,
  cashFlowTodayHref,
  dailyAxisTicks,
  daysWithTransactions,
  parseCashFlowParams,
  shiftCashFlow,
  withCashFlowMode,
  withMonthWindow,
} from "./cash-flow";

// 15/12/2026, 10:00 em São Paulo.
const now = new Date("2026-12-15T13:00:00Z");

const monthly = (
  endMonthKey: string,
  months: 6 | 12 = 6,
): Extract<CashFlowState, { mode: "monthly" }> => ({
  mode: "monthly",
  months,
  endMonthKey,
});

const daily = (monthKey: string): CashFlowState => ({
  mode: "daily",
  monthKey,
});

describe("parseCashFlowParams", () => {
  it("sem parâmetros, é o mensal de 6 meses terminando no mês atual", () => {
    expect(parseCashFlowParams({}, now)).toEqual(monthly("2026-12-01"));
  });

  it("na virada do mês, segue o fuso de São Paulo", () => {
    // 01/01/2027 01:00 UTC ainda é 31/12/2026 em São Paulo.
    expect(parseCashFlowParams({}, new Date("2027-01-01T01:00:00Z"))).toEqual(
      monthly("2026-12-01"),
    );
  });

  it("lê a janela de 12 meses e o mês final", () => {
    expect(parseCashFlowParams({ meses: "12", ate: "2026-06" }, now)).toEqual(
      monthly("2026-06-01", 12),
    );
  });

  it.each(["3", "24", "abc", ""])("janela inválida (%j) cai em 6", (meses) => {
    expect(parseCashFlowParams({ meses }, now)).toEqual(monthly("2026-12-01"));
  });

  it("lê o modo diário com o mês", () => {
    expect(
      parseCashFlowParams({ modo: "diario", mes: "2026-02" }, now),
    ).toEqual(daily("2026-02-01"));
  });

  it("com o parâmetro repetido, vale o primeiro", () => {
    expect(
      parseCashFlowParams({ modo: ["diario", "x"], mes: ["2026-03"] }, now),
    ).toEqual(daily("2026-03-01"));
  });

  it.each(["2026-13", "2026-00", "2026-1", "2026-12-10", "abc"])(
    "mês inválido (%j) cai no mês atual",
    (mes) => {
      expect(parseCashFlowParams({ modo: "diario", mes }, now)).toEqual(
        daily("2026-12-01"),
      );
      expect(parseCashFlowParams({ ate: mes }, now)).toEqual(
        monthly("2026-12-01"),
      );
    },
  );

  it("modo desconhecido cai no mensal", () => {
    expect(parseCashFlowParams({ modo: "semanal" }, now)).toEqual(
      monthly("2026-12-01"),
    );
  });
});

describe("cashFlowHref", () => {
  it.each([
    monthly("2026-12-01"),
    monthly("2027-03-01", 12),
    daily("2026-02-01"),
  ])("volta igual pelo parseCashFlowParams (%j)", (state) => {
    const href = cashFlowHref(state);
    expect(href.startsWith("/relatorios/entradas-saidas?")).toBe(true);
    const url = new URL(href, "http://x");
    expect(
      parseCashFlowParams(Object.fromEntries(url.searchParams), now),
    ).toEqual(state);
  });

  it("usa os nomes em pt-BR", () => {
    expect(cashFlowHref(monthly("2026-12-01", 12))).toBe(
      "/relatorios/entradas-saidas?meses=12&ate=2026-12",
    );
    expect(cashFlowHref(daily("2026-02-01"))).toBe(
      "/relatorios/entradas-saidas?modo=diario&mes=2026-02",
    );
  });
});

describe("cashFlowRange", () => {
  it("6 meses terminando no fim do mês final", () => {
    expect(cashFlowRange(monthly("2026-12-01"))).toEqual({
      startKey: "2026-07-01",
      endKey: "2026-12-31",
    });
  });

  it("12 meses, virando o ano", () => {
    expect(cashFlowRange(monthly("2027-02-01", 12))).toEqual({
      startKey: "2026-03-01",
      endKey: "2027-02-28",
    });
  });

  it("no diário, o mês inteiro", () => {
    expect(cashFlowRange(daily("2028-02-01"))).toEqual({
      startKey: "2028-02-01",
      endKey: "2028-02-29",
    });
  });
});

describe("shiftCashFlow", () => {
  it("no mensal, anda a janela inteira", () => {
    expect(shiftCashFlow(monthly("2026-12-01"), -1)).toEqual(
      monthly("2026-06-01"),
    );
    expect(shiftCashFlow(monthly("2026-12-01", 12), 1)).toEqual(
      monthly("2027-12-01", 12),
    );
  });

  it("no diário, anda 1 mês", () => {
    expect(shiftCashFlow(daily("2026-01-01"), -1)).toEqual(daily("2025-12-01"));
    expect(shiftCashFlow(daily("2026-12-01"), 1)).toEqual(daily("2027-01-01"));
  });
});

describe("withCashFlowMode / withMonthWindow", () => {
  it("mensal → diário abre o último mês da janela", () => {
    expect(withCashFlowMode(monthly("2026-10-01", 12), "daily")).toEqual(
      daily("2026-10-01"),
    );
  });

  it("diário → mensal (6 meses) termina no mês aberto", () => {
    expect(withCashFlowMode(daily("2026-03-01"), "monthly")).toEqual(
      monthly("2026-03-01"),
    );
  });

  it("o mesmo modo não muda nada", () => {
    const state = monthly("2026-10-01", 12);
    expect(withCashFlowMode(state, "monthly")).toBe(state);
  });

  it("trocar a janela mantém o mês final", () => {
    expect(withMonthWindow(monthly("2026-10-01"), 12)).toEqual(
      monthly("2026-10-01", 12),
    );
  });
});

describe("cashFlowTodayHref", () => {
  it("é null quando o período contém hoje", () => {
    expect(cashFlowTodayHref(monthly("2026-12-01"), now)).toBeNull();
    // A janela de 6 meses até fev/2027 também contém dez/2026.
    expect(cashFlowTodayHref(monthly("2027-02-01"), now)).toBeNull();
    expect(cashFlowTodayHref(daily("2026-12-01"), now)).toBeNull();
  });

  it("volta ao mês atual com o mesmo modo e a mesma janela", () => {
    expect(cashFlowTodayHref(monthly("2026-06-01", 12), now)).toBe(
      "/relatorios/entradas-saidas?meses=12&ate=2026-12",
    );
    expect(cashFlowTodayHref(daily("2026-03-01"), now)).toBe(
      "/relatorios/entradas-saidas?modo=diario&mes=2026-12",
    );
  });
});

describe("cashFlowLabel", () => {
  it("janela dentro de um ano", () => {
    expect(cashFlowLabel(monthly("2026-12-01"), now)).toBe("jul a dez de 2026");
  });

  it("janela que vira o ano", () => {
    expect(cashFlowLabel(monthly("2027-06-01", 12), now)).toBe(
      "jul/26 a jun/27",
    );
  });

  it("no diário, o mês por extenso", () => {
    expect(cashFlowLabel(daily("2026-03-01"), now)).toBe("Março de 2026");
  });
});

describe("buildMonthlySeries", () => {
  const totals: DayTypeTotal[] = [
    { dateKey: "2026-07-01", type: "income", totalCents: 500_000 },
    { dateKey: "2026-07-31", type: "expense", totalCents: 120_000 },
    { dateKey: "2026-07-15", type: "expense", totalCents: 30_000 },
    { dateKey: "2026-09-10", type: "expense", totalCents: 4_990 },
    { dateKey: "2026-12-15", type: "income", totalCents: 100 },
    // Fora da janela: ignorados.
    { dateKey: "2026-06-30", type: "expense", totalCents: 999 },
    { dateKey: "2027-01-01", type: "income", totalCents: 999 },
  ];

  it("um ponto por mês, em ordem, com zero nos meses sem lançamento", () => {
    const series = buildMonthlySeries(totals, monthly("2026-12-01"), now);

    expect(series.map((point) => point.monthKey)).toEqual([
      "2026-07-01",
      "2026-08-01",
      "2026-09-01",
      "2026-10-01",
      "2026-11-01",
      "2026-12-01",
    ]);
    expect(
      series.map(({ incomeCents, expenseCents, balanceCents }) => [
        incomeCents,
        expenseCents,
        balanceCents,
      ]),
    ).toEqual([
      [500_000, 150_000, 350_000],
      [0, 0, 0],
      [0, 4_990, -4_990],
      [0, 0, 0],
      [0, 0, 0],
      [100, 0, 100],
    ]);
  });

  it("rótulos curtos e título por extenso", () => {
    const [july] = buildMonthlySeries(totals, monthly("2026-12-01"), now);
    expect(july.label).toBe("jul");
    expect(july.title).toBe("Julho de 2026");
  });

  it("numa janela que vira o ano, janeiro leva o ano", () => {
    const series = buildMonthlySeries([], monthly("2027-02-01"), now);
    expect(series.map((point) => point.label)).toEqual([
      "set",
      "out",
      "nov",
      "dez",
      "jan/27",
      "fev",
    ]);
  });

  it("meses futuros sem lançamento não têm saldo (a linha para no mês atual)", () => {
    const series = buildMonthlySeries(
      [{ dateKey: "2027-02-10", type: "expense", totalCents: 1_000 }],
      monthly("2027-03-01"),
      now,
    );
    expect(series.map((point) => point.balanceCents)).toEqual([
      0, // out
      0, // nov
      0, // dez (atual)
      null, // jan
      -1_000, // fev: lançamento com data futura
      null, // mar
    ]);
  });
});

describe("buildDailySeries", () => {
  const totals: DayTypeTotal[] = [
    { dateKey: "2026-12-01", type: "expense", totalCents: 2_000 },
    { dateKey: "2026-12-05", type: "income", totalCents: 10_000 },
    { dateKey: "2026-12-05", type: "expense", totalCents: 1_500 },
    { dateKey: "2026-12-10", type: "expense", totalCents: 500 },
    // Outro mês: ignorado.
    { dateKey: "2026-11-30", type: "income", totalCents: 99_999 },
  ];

  it("um ponto por dia do mês", () => {
    const series = buildDailySeries(totals, "2026-12-01", now);
    expect(series).toHaveLength(31);
    expect(series[0]).toMatchObject({
      dateKey: "2026-12-01",
      day: 1,
      incomeCents: 0,
      expenseCents: 2_000,
    });
    expect(series[30].dateKey).toBe("2026-12-31");
  });

  it("saldo acumulado começa do zero no dia 1 e para em hoje", () => {
    const series = buildDailySeries(totals, "2026-12-01", now);
    const cumulative = series.map((point) => point.cumulativeCents);
    expect(cumulative.slice(0, 5)).toEqual([
      -2_000, -2_000, -2_000, -2_000, 6_500,
    ]);
    expect(cumulative[9]).toBe(6_000); // dia 10
    expect(cumulative[14]).toBe(6_000); // dia 15 (hoje)
    expect(cumulative.slice(15).every((value) => value === null)).toBe(true);
  });

  it("com lançamento de data futura, a linha vai até ele", () => {
    const series = buildDailySeries(
      [{ dateKey: "2026-12-20", type: "income", totalCents: 700 }],
      "2026-12-01",
      now,
    );
    expect(series[19].cumulativeCents).toBe(700);
    expect(series[20].cumulativeCents).toBeNull();
  });

  it("mês passado inteiro tem linha", () => {
    const series = buildDailySeries([], "2026-02-01", now);
    expect(series).toHaveLength(28);
    expect(series.every((point) => point.cumulativeCents === 0)).toBe(true);
  });

  it("título do dia relativo a hoje", () => {
    const series = buildDailySeries([], "2026-12-01", now);
    expect(series[14].title).toBe("Hoje");
    expect(series[13].title).toBe("Ontem");
  });
});

describe("daysWithTransactions", () => {
  it("só os dias com lançamento, do mais recente para o mais antigo", () => {
    const series = buildDailySeries(
      [
        { dateKey: "2026-12-02", type: "expense", totalCents: 100 },
        { dateKey: "2026-12-09", type: "income", totalCents: 100 },
        { dateKey: "2026-12-09", type: "expense", totalCents: 100 },
      ],
      "2026-12-01",
      now,
    );
    expect(daysWithTransactions(series).map((point) => point.dateKey)).toEqual([
      "2026-12-09",
      "2026-12-02",
    ]);
  });
});

describe("dailyAxisTicks", () => {
  it("dia 1 e a cada 5 dias", () => {
    expect(dailyAxisTicks(31)).toEqual([1, 5, 10, 15, 20, 25, 30]);
    expect(dailyAxisTicks(28)).toEqual([1, 5, 10, 15, 20, 25]);
  });
});
