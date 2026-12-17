import { describe, expect, it } from "vitest";

import {
  budgetPercent,
  budgetStatus,
  computeBudgetProgress,
  isBudgetAlert,
  sortBudgets,
} from "./progress";

describe("budgetStatus", () => {
  it("fica ok abaixo de 80%", () => {
    expect(budgetStatus(0, 100_00)).toBe("ok");
    expect(budgetStatus(79_99, 100_00)).toBe("ok");
  });

  it("entra em atenção a partir de 80%, sem arredondar para cima", () => {
    expect(budgetStatus(80_00, 100_00)).toBe("warning");
    expect(budgetStatus(99_99, 100_00)).toBe("warning");
    // 79,999…%: ainda ok.
    expect(budgetStatus(7_999, 10_000)).toBe("ok");
    expect(budgetStatus(8_000, 10_000)).toBe("warning");
  });

  it("estoura ao atingir o limite", () => {
    expect(budgetStatus(100_00, 100_00)).toBe("over");
    expect(budgetStatus(150_00, 100_00)).toBe("over");
  });

  it("recusa limite zero ou gasto negativo", () => {
    expect(() => budgetStatus(10, 0)).toThrow(RangeError);
    expect(() => budgetStatus(-1, 100)).toThrow(RangeError);
    expect(() => budgetStatus(1.5, 100)).toThrow(RangeError);
  });
});

describe("budgetPercent", () => {
  it("arredonda para baixo", () => {
    expect(budgetPercent(0, 100_00)).toBe(0);
    expect(budgetPercent(33_33, 100_00)).toBe(33);
    expect(budgetPercent(99_99, 100_00)).toBe(99);
    expect(budgetPercent(1, 300_00)).toBe(0);
  });

  it("passa de 100% quando estoura", () => {
    expect(budgetPercent(100_00, 100_00)).toBe(100);
    expect(budgetPercent(250_00, 100_00)).toBe(250);
  });

  it("concorda com o status nas bordas", () => {
    for (const spent of [7_999, 8_000, 9_999, 10_000]) {
      const percent = budgetPercent(spent, 10_000);
      const status = budgetStatus(spent, 10_000);
      expect(status === "over").toBe(percent >= 100);
      expect(status === "ok").toBe(percent < 80);
    }
  });
});

describe("computeBudgetProgress", () => {
  it("calcula quanto resta e a média diária contando hoje", () => {
    // 17/12: faltam 15 dias (17 a 31). Resta R$ 150,00 → R$ 10,00 por dia.
    expect(
      computeBudgetProgress(
        { spentCents: 250_00, limitCents: 400_00 },
        "2026-12-17",
      ),
    ).toEqual({
      spentCents: 250_00,
      limitCents: 400_00,
      percent: 62,
      status: "ok",
      remainingCents: 150_00,
      dailyAvailableCents: 10_00,
    });
  });

  it("arredonda a média diária para baixo, em centavos", () => {
    // R$ 100,00 em 3 dias (29 a 31/12) = R$ 33,33.
    const progress = computeBudgetProgress(
      { spentCents: 0, limitCents: 100_00 },
      "2026-12-29",
    );
    expect(progress.dailyAvailableCents).toBe(33_33);
  });

  it("no último dia do mês, divide por 1", () => {
    const progress = computeBudgetProgress(
      { spentCents: 90_00, limitCents: 100_00 },
      "2026-11-30",
    );
    expect(progress.status).toBe("warning");
    expect(progress.dailyAvailableCents).toBe(10_00);
  });

  it("sem saldo, não tem média diária e o que resta fica negativo", () => {
    const exact = computeBudgetProgress(
      { spentCents: 100_00, limitCents: 100_00 },
      "2026-12-10",
    );
    expect(exact.remainingCents).toBe(0);
    expect(exact.dailyAvailableCents).toBeNull();

    const over = computeBudgetProgress(
      { spentCents: 130_00, limitCents: 100_00 },
      "2026-12-10",
    );
    expect(over.status).toBe("over");
    expect(over.percent).toBe(130);
    expect(over.remainingCents).toBe(-30_00);
    expect(over.dailyAvailableCents).toBeNull();
  });

  it("menos de 1 centavo por dia vira zero, mas ainda resta saldo", () => {
    const progress = computeBudgetProgress(
      { spentCents: 99_95, limitCents: 100_00 },
      "2026-12-01",
    );
    expect(progress.remainingCents).toBe(5);
    expect(progress.dailyAvailableCents).toBe(0);
  });
});

describe("isBudgetAlert", () => {
  it("só atenção e estourou vão para a Início", () => {
    expect(isBudgetAlert("ok")).toBe(false);
    expect(isBudgetAlert("warning")).toBe(true);
    expect(isBudgetAlert("over")).toBe(true);
  });
});

describe("sortBudgets", () => {
  const item = (name: string, spentCents: number, limitCents: number) => ({
    category: { name },
    progress: { spentCents, limitCents },
  });

  it("põe o maior % gasto primeiro", () => {
    const sorted = sortBudgets([
      item("Lazer", 10_00, 100_00),
      item("Mercado", 120_00, 100_00),
      item("Alimentação", 85_00, 100_00),
    ]);
    expect(sorted.map((b) => b.category.name)).toEqual([
      "Mercado",
      "Alimentação",
      "Lazer",
    ]);
  });

  it("compara a fração exata, não o % arredondado", () => {
    // 50,5% e 50,9% arredondam para 50%, mas 50,9% vem antes.
    const sorted = sortBudgets([
      item("A", 50_50, 100_00),
      item("B", 50_90, 100_00),
    ]);
    expect(sorted.map((b) => b.category.name)).toEqual(["B", "A"]);
  });

  it("desempata pelo nome em pt-BR, ignorando acentos e maiúsculas", () => {
    const sorted = sortBudgets([
      item("transporte", 0, 100_00),
      item("Saúde", 0, 50_00),
      item("Alimentação", 0, 300_00),
    ]);
    expect(sorted.map((b) => b.category.name)).toEqual([
      "Alimentação",
      "Saúde",
      "transporte",
    ]);
  });

  it("não altera a lista original", () => {
    const list = [item("B", 0, 1), item("A", 1, 1)];
    sortBudgets(list);
    expect(list.map((b) => b.category.name)).toEqual(["B", "A"]);
  });
});
