import { describe, expect, it } from "vitest";

import type { DayTypeTotal } from "@/features/transactions/statement";

import {
  compareSpending,
  formatSpendingComparison,
  sumExpensesUntil,
} from "./comparison";

describe("compareSpending", () => {
  it("gastou menos", () => {
    expect(compareSpending(88_00, 100_00)).toEqual({
      direction: "less",
      percent: 12,
    });
  });

  it("gastou mais", () => {
    expect(compareSpending(150_00, 100_00)).toEqual({
      direction: "more",
      percent: 50,
    });
  });

  it("mais que o dobro passa de 100%", () => {
    expect(compareSpending(350_00, 100_00)).toEqual({
      direction: "more",
      percent: 250,
    });
  });

  it("nada gasto agora é 100% a menos", () => {
    expect(compareSpending(0, 100_00)).toEqual({
      direction: "less",
      percent: 100,
    });
  });

  it("arredonda para o inteiro mais próximo", () => {
    // 1/3 = 33,33…% e 2/3 = 66,66…%
    expect(compareSpending(200_00, 300_00)).toEqual({
      direction: "less",
      percent: 33,
    });
    expect(compareSpending(500_00, 300_00)).toEqual({
      direction: "more",
      percent: 67,
    });
  });

  it("valores iguais", () => {
    expect(compareSpending(100_00, 100_00)).toEqual({ direction: "equal" });
  });

  it("variação abaixo de 0,5% conta como igual", () => {
    expect(compareSpending(100_40, 100_00)).toEqual({ direction: "equal" });
    expect(compareSpending(99_60, 100_00)).toEqual({ direction: "equal" });
  });

  it("sem gasto no período anterior não compara", () => {
    expect(compareSpending(50_00, 0)).toBeNull();
    expect(compareSpending(0, 0)).toBeNull();
  });
});

describe("formatSpendingComparison", () => {
  it("monta a frase", () => {
    expect(
      formatSpendingComparison({ direction: "less", percent: 12 }, "10 de nov"),
    ).toBe("12% a menos que até 10 de nov");
    expect(
      formatSpendingComparison({ direction: "more", percent: 5 }, "10 de nov"),
    ).toBe("5% a mais que até 10 de nov");
    expect(formatSpendingComparison({ direction: "equal" }, "10 de nov")).toBe(
      "Mesmo gasto que até 10 de nov",
    );
  });
});

describe("sumExpensesUntil", () => {
  const totals: DayTypeTotal[] = [
    { dateKey: "2026-12-01", type: "expense", totalCents: 10_00 },
    { dateKey: "2026-12-01", type: "income", totalCents: 500_00 },
    { dateKey: "2026-12-10", type: "expense", totalCents: 20_00 },
    { dateKey: "2026-12-20", type: "expense", totalCents: 40_00 },
  ];

  it("soma só as saídas até o dia, incluído", () => {
    expect(sumExpensesUntil(totals, "2026-12-10")).toBe(30_00);
  });

  it("deixa de fora as saídas com data futura", () => {
    expect(sumExpensesUntil(totals, "2026-12-09")).toBe(10_00);
  });

  it("sem lançamentos, zero", () => {
    expect(sumExpensesUntil([], "2026-12-10")).toBe(0);
  });
});
