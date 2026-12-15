import { describe, expect, it } from "vitest";

import {
  buildMonthlyBreakdown,
  type CategoryNatureTotal,
  type CategoryRef,
  categoryChange,
  comparisonBaseLabel,
  formatPercent,
  formatShare,
  monthlyComparisonRanges,
  monthlyReportHref,
  parseMonthlyReportMonth,
  UNCATEGORIZED_KEY,
} from "./monthly";

// 15/12/2026, 10:00 em São Paulo.
const now = new Date("2026-12-15T13:00:00Z");

const food: CategoryRef = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Alimentação",
  icon: "utensils",
  color: "orange",
};
const home: CategoryRef = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "Moradia",
  icon: "house",
  color: "blue",
};
const fun: CategoryRef = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "Lazer",
  icon: "party-popper",
  color: "pink",
};
const health: CategoryRef = {
  id: "44444444-4444-4444-8444-444444444444",
  name: "Saúde",
  icon: "heart-pulse",
  color: "red",
};

const total = (
  category: CategoryRef | null,
  totalCents: number,
  nature: CategoryNatureTotal["nature"] = "variable",
): CategoryNatureTotal => ({ category, nature, totalCents });

describe("parseMonthlyReportMonth / monthlyReportHref", () => {
  it("sem parâmetro, é o mês atual de São Paulo", () => {
    expect(parseMonthlyReportMonth({}, now)).toBe("2026-12-01");
  });

  it("lê o mês da URL", () => {
    expect(parseMonthlyReportMonth({ mes: "2026-03" }, now)).toBe("2026-03-01");
  });

  it.each(["2026-13", "abc", "2026-1"])(
    "mês inválido (%j) cai no atual",
    (mes) => {
      expect(parseMonthlyReportMonth({ mes }, now)).toBe("2026-12-01");
    },
  );

  it("monta o endereço com o mês de qualquer dia", () => {
    expect(monthlyReportHref("2026-11-20")).toBe(
      "/relatorios/mensal?mes=2026-11",
    );
  });
});

describe("monthlyComparisonRanges", () => {
  it("no mês atual, compara com o mesmo período do mês anterior", () => {
    expect(monthlyComparisonRanges("2026-12-01", now)).toEqual({
      current: { startKey: "2026-12-01", endKey: "2026-12-31" },
      previous: { startKey: "2026-11-01", endKey: "2026-11-15" },
      isCurrentMonth: true,
    });
  });

  it("no mês atual, nos dias 29 a 31, limita ao último dia do mês anterior", () => {
    // 31/03/2027, 10:00 em São Paulo.
    const ranges = monthlyComparisonRanges(
      "2027-03-01",
      new Date("2027-03-31T13:00:00Z"),
    );
    expect(ranges.previous).toEqual({
      startKey: "2027-02-01",
      endKey: "2027-02-28",
    });
  });

  it("no mês atual, segue o fuso de São Paulo na virada", () => {
    // 01/12/2026 02:00 UTC ainda é 30/11/2026 em São Paulo.
    const ranges = monthlyComparisonRanges(
      "2026-11-01",
      new Date("2026-12-01T02:00:00Z"),
    );
    expect(ranges.isCurrentMonth).toBe(true);
    expect(ranges.previous).toEqual({
      startKey: "2026-10-01",
      endKey: "2026-10-30",
    });
  });

  it("em mês passado, compara o mês inteiro com o anterior inteiro", () => {
    expect(monthlyComparisonRanges("2026-03-01", now)).toEqual({
      current: { startKey: "2026-03-01", endKey: "2026-03-31" },
      previous: { startKey: "2026-02-01", endKey: "2026-02-28" },
      isCurrentMonth: false,
    });
  });

  it("em janeiro, a base é dezembro do ano anterior", () => {
    expect(monthlyComparisonRanges("2026-01-01", now).previous).toEqual({
      startKey: "2025-12-01",
      endKey: "2025-12-31",
    });
  });

  it("em mês futuro, também compara meses inteiros", () => {
    const ranges = monthlyComparisonRanges("2027-01-01", now);
    expect(ranges.isCurrentMonth).toBe(false);
    expect(ranges.previous).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-31",
    });
  });
});

describe("comparisonBaseLabel", () => {
  it("no mês atual, mostra o período da base", () => {
    expect(
      comparisonBaseLabel(monthlyComparisonRanges("2026-12-01", now), now),
    ).toBe("Variação comparada com 1 a 15 de nov");
  });

  it("no dia 1, a base é um dia só", () => {
    const dayOne = new Date("2026-12-01T13:00:00Z");
    expect(
      comparisonBaseLabel(
        monthlyComparisonRanges("2026-12-01", dayOne),
        dayOne,
      ),
    ).toBe("Variação comparada com 1 de nov");
  });

  it("em outro mês, mostra o mês anterior", () => {
    expect(
      comparisonBaseLabel(monthlyComparisonRanges("2026-03-01", now), now),
    ).toBe("Variação comparada com fevereiro de 2026");
  });
});

describe("categoryChange", () => {
  it("aumento, com o % sobre a base", () => {
    expect(categoryChange(15_000, 10_000)).toEqual({
      deltaCents: 5_000,
      percent: 50,
    });
  });

  it("redução, com o % sem sinal", () => {
    expect(categoryChange(7_500, 10_000)).toEqual({
      deltaCents: -2_500,
      percent: 25,
    });
  });

  it("sem gasto na base, é nova (sem %)", () => {
    expect(categoryChange(3_000, 0)).toEqual({
      deltaCents: 3_000,
      percent: null,
    });
  });

  it("sem gasto no mês, cai 100%", () => {
    expect(categoryChange(0, 4_000)).toEqual({
      deltaCents: -4_000,
      percent: 100,
    });
  });

  it("arredonda o %", () => {
    expect(categoryChange(10_005, 10_000).percent).toBe(0);
    expect(categoryChange(13_335, 10_000).percent).toBe(33);
  });
});

describe("buildMonthlyBreakdown", () => {
  it("soma das categorias = total de saídas do mês", () => {
    const current = [
      total(food, 12_345, "variable"),
      total(food, 1_000, "fixed"),
      total(home, 250_000, "fixed"),
      total(null, 999, "variable"),
      total(fun, 1, "variable"),
    ];
    const breakdown = buildMonthlyBreakdown(current, []);
    const sumOfRows = breakdown.rows.reduce(
      (sum, row) => sum + row.totalCents,
      0,
    );
    const sumOfInput = current.reduce((sum, item) => sum + item.totalCents, 0);

    expect(breakdown.totalCents).toBe(sumOfInput);
    expect(sumOfRows).toBe(breakdown.totalCents);
    expect(breakdown.nature.fixedCents + breakdown.nature.variableCents).toBe(
      breakdown.totalCents,
    );
  });

  it("junta as naturezas de uma categoria numa linha só", () => {
    const { rows } = buildMonthlyBreakdown(
      [total(food, 3_000, "variable"), total(food, 2_000, "fixed")],
      [],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ key: food.id, totalCents: 5_000 });
  });

  it("separa fixos e variáveis", () => {
    const { nature } = buildMonthlyBreakdown(
      [
        total(home, 200_000, "fixed"),
        total(food, 3_000, "variable"),
        total(food, 2_000, "fixed"),
      ],
      [],
    );
    expect(nature).toEqual({ fixedCents: 202_000, variableCents: 3_000 });
  });

  it('saídas sem categoria viram "A categorizar"', () => {
    const { rows } = buildMonthlyBreakdown(
      [total(null, 500)],
      [total(null, 200)],
    );
    expect(rows).toEqual([
      {
        key: UNCATEGORIZED_KEY,
        category: null,
        totalCents: 500,
        previousCents: 200,
        change: { deltaCents: 300, percent: 150 },
      },
    ]);
  });

  it("ordena da maior para a menor e, no empate, pelo nome em pt-BR", () => {
    const { rows } = buildMonthlyBreakdown(
      [total(fun, 1_000), total(home, 5_000), total(food, 1_000)],
      [],
    );
    expect(rows.map((row) => row.key)).toEqual([home.id, food.id, fun.id]);
  });

  it("categoria só da base vai para o fim, com R$ 0 e ↓ 100%", () => {
    const { rows, totalCents } = buildMonthlyBreakdown(
      [total(food, 1_000)],
      [total(health, 8_000), total(food, 500), total(fun, 9_000)],
    );
    expect(rows.map((row) => row.key)).toEqual([food.id, fun.id, health.id]);
    expect(rows[2]).toMatchObject({
      totalCents: 0,
      previousCents: 8_000,
      change: { deltaCents: -8_000, percent: 100 },
    });
    expect(totalCents).toBe(1_000);
  });

  it("maior aumento em R$, não em %", () => {
    // Lazer: +R$ 15 (+300%); Moradia: +R$ 100 (+10%).
    const { topIncrease } = buildMonthlyBreakdown(
      [total(fun, 2_000), total(home, 110_000)],
      [total(fun, 500), total(home, 100_000)],
    );
    expect(topIncrease?.key).toBe(home.id);
  });

  it("categoria nova também conta como aumento", () => {
    const { topIncrease } = buildMonthlyBreakdown(
      [total(health, 30_000), total(food, 10_000)],
      [total(food, 9_000)],
    );
    expect(topIncrease).toMatchObject({
      key: health.id,
      change: { deltaCents: 30_000, percent: null },
    });
  });

  it("sem nenhum aumento, não há destaque", () => {
    const { topIncrease } = buildMonthlyBreakdown(
      [total(food, 1_000), total(home, 5_000)],
      [total(food, 1_000), total(home, 6_000)],
    );
    expect(topIncrease).toBeNull();
  });

  it("no empate do aumento, fica a categoria com mais gasto", () => {
    const { topIncrease } = buildMonthlyBreakdown(
      [total(food, 2_000), total(home, 5_000)],
      [total(food, 1_000), total(home, 4_000)],
    );
    expect(topIncrease?.key).toBe(home.id);
  });

  it("sem lançamentos, fica vazio", () => {
    expect(buildMonthlyBreakdown([], [])).toEqual({
      totalCents: 0,
      rows: [],
      nature: { fixedCents: 0, variableCents: 0 },
      topIncrease: null,
    });
  });
});

describe("formatShare", () => {
  it("% inteiro do total", () => {
    expect(formatShare(3_200, 10_000)).toBe("32%");
    expect(formatShare(10_000, 10_000)).toBe("100%");
  });

  it('parte pequena que arredonda para zero vira "<1%"', () => {
    expect(formatShare(1, 10_000)).toBe("<1%");
  });

  it("sem parte (ou sem total), 0%", () => {
    expect(formatShare(0, 10_000)).toBe("0%");
    expect(formatShare(0, 0)).toBe("0%");
  });
});

describe("formatPercent", () => {
  it("formata em pt-BR", () => {
    expect(formatPercent(12)).toBe("12%");
    expect(formatPercent(1250)).toBe("1.250%");
  });

  it('variação que arredonda para zero vira "<1%"', () => {
    expect(formatPercent(0)).toBe("<1%");
  });
});
