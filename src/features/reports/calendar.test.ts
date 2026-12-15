import { describe, expect, it } from "vitest";

import { formatBRL } from "@/lib/money";

import {
  buildCalendarWeeks,
  calendarDayLabel,
  calendarHref,
  type CalendarDay,
  expenseTotalsByDay,
  parseCalendarMonth,
  quartileLevels,
} from "./calendar";

// 15/12/2026, 10:00 em São Paulo.
const now = new Date("2026-12-15T13:00:00Z");

describe("parseCalendarMonth", () => {
  it("sem parâmetro, é o mês atual de São Paulo", () => {
    expect(parseCalendarMonth({}, now)).toBe("2026-12-01");
  });

  it("na virada do mês, segue o fuso de São Paulo, não o UTC", () => {
    // 01/01/2027 01:00 UTC ainda é 31/12/2026 em São Paulo.
    expect(parseCalendarMonth({}, new Date("2027-01-01T01:00:00Z"))).toBe(
      "2026-12-01",
    );
  });

  it("lê o mês yyyy-mm", () => {
    expect(parseCalendarMonth({ mes: "2026-02" }, now)).toBe("2026-02-01");
  });

  it("com o parâmetro repetido, vale o primeiro", () => {
    expect(parseCalendarMonth({ mes: ["2026-03", "2026-04"] }, now)).toBe(
      "2026-03-01",
    );
  });

  it.each(["2026-13", "2026-00", "2026-1", "2026-12-10", "abc", ""])(
    "valor inválido (%j) cai no mês atual",
    (mes) => {
      expect(parseCalendarMonth({ mes }, now)).toBe("2026-12-01");
    },
  );
});

describe("calendarHref", () => {
  it("usa só o ano e o mês", () => {
    expect(calendarHref("2026-12-15")).toBe("/relatorios?mes=2026-12");
  });

  it("volta pelo parseCalendarMonth", () => {
    const href = new URL(calendarHref("2027-01-01"), "http://x");
    expect(parseCalendarMonth(Object.fromEntries(href.searchParams), now)).toBe(
      "2027-01-01",
    );
  });
});

describe("expenseTotalsByDay", () => {
  it("soma só as saídas de cada dia", () => {
    const byDay = expenseTotalsByDay([
      { dateKey: "2026-12-01", type: "expense", totalCents: 1000 },
      { dateKey: "2026-12-01", type: "income", totalCents: 50_000 },
      { dateKey: "2026-12-02", type: "income", totalCents: 300 },
      { dateKey: "2026-12-03", type: "expense", totalCents: 250 },
    ]);

    expect(Object.fromEntries(byDay)).toEqual({
      "2026-12-01": 1000,
      "2026-12-03": 250,
    });
  });
});

/** Níveis na mesma ordem dos valores. */
function levelsOf(values: number[]) {
  const levels = quartileLevels(values);
  return values.map((value) => levels.get(value) ?? 0);
}

describe("quartileLevels", () => {
  it("com 4 valores diferentes, um em cada nível", () => {
    expect(levelsOf([400, 100, 300, 200])).toEqual([4, 1, 3, 2]);
  });

  it("com 8 valores, dois em cada nível", () => {
    expect(levelsOf([10, 20, 30, 40, 50, 60, 70, 80])).toEqual([
      1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });

  it("um gasto muito alto não achata a cor dos outros dias", () => {
    // Mês com 20 dias de gasto do dia a dia e o aluguel.
    const daily = [
      1500, 2200, 3000, 1800, 4500, 2500, 3900, 1200, 6000, 2800, 3300, 5100,
      900, 4100, 2000, 3600, 5500, 1600, 4800, 2400,
    ];
    const rent = 250_000;
    const levels = quartileLevels([...daily, rent]);

    expect(levels.get(rent)).toBe(4);
    // Os dias comuns continuam espalhados pelas quatro cores.
    const dailyLevels = new Set(daily.map((value) => levels.get(value)));
    expect(dailyLevels).toEqual(new Set([1, 2, 3, 4]));
    expect(levels.get(900)).toBe(1);
    expect(levels.get(6000)).toBe(4);
  });

  it("cada nível fica com cerca de um quarto dos dias", () => {
    const values = Array.from({ length: 30 }, (_, i) => (i + 1) * 100);
    const levels = quartileLevels(values);
    const counts = [1, 2, 3, 4].map(
      (level) => values.filter((value) => levels.get(value) === level).length,
    );

    for (const count of counts) {
      expect(count).toBeGreaterThanOrEqual(7);
      expect(count).toBeLessThanOrEqual(8);
    }
  });

  it("um só dia com gasto fica no meio da escala (nível 3)", () => {
    expect(levelsOf([5000])).toEqual([3]);
  });

  it("com 2 dias, o menor e o maior ficam bem separados", () => {
    expect(levelsOf([100, 9000])).toEqual([2, 4]);
  });

  it("com 3 dias, o maior fica no nível 4 e o menor no 1", () => {
    expect(levelsOf([300, 100, 200])).toEqual([4, 1, 3]);
  });

  it("dias com o mesmo gasto ficam com a mesma cor", () => {
    expect(levelsOf([500, 500, 500, 500])).toEqual([3, 3, 3, 3]);
    expect(levelsOf([100, 200, 200, 300])).toEqual([1, 3, 3, 4]);
  });

  it("zero e negativos não entram (nível 0)", () => {
    expect(levelsOf([0, -100, 100])).toEqual([0, 0, 3]);
  });

  it("sem valores, nenhum nível", () => {
    expect(quartileLevels([]).size).toBe(0);
  });
});

describe("buildCalendarWeeks", () => {
  const days = (weeks: ReturnType<typeof buildCalendarWeeks>) =>
    weeks.flat().filter((day): day is CalendarDay => day !== null);

  it("dezembro de 2026: começa na terça, com a segunda vazia", () => {
    const weeks = buildCalendarWeeks("2026-12-01", new Map(), "2026-12-15");

    expect(weeks).toHaveLength(5);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]?.dateKey).toBe("2026-12-01");
    // 31/12/2026 é quinta: sexta, sábado e domingo ficam vazios.
    expect(weeks[4].map((day) => day?.day ?? null)).toEqual([
      28,
      29,
      30,
      31,
      null,
      null,
      null,
    ]);
    expect(days(weeks)).toHaveLength(31);
  });

  it("mês que começa na segunda não tem célula vazia no início", () => {
    // 01/06/2026 é segunda.
    const weeks = buildCalendarWeeks("2026-06-01", new Map(), "2026-12-15");
    expect(weeks[0][0]?.dateKey).toBe("2026-06-01");
  });

  it("mês que começa no domingo tem seis células vazias no início", () => {
    // 01/02/2026 é domingo; fevereiro de 2026 ocupa 5 semanas.
    const weeks = buildCalendarWeeks("2026-02-01", new Map(), "2026-12-15");
    expect(weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(weeks[0][6]?.dateKey).toBe("2026-02-01");
    expect(days(weeks).at(-1)?.dateKey).toBe("2026-02-28");
  });

  it("aceita qualquer dia do mês como referência", () => {
    const fromFirst = buildCalendarWeeks("2026-12-01", new Map(), "2026-12-15");
    const fromMiddle = buildCalendarWeeks(
      "2026-12-20",
      new Map(),
      "2026-12-15",
    );
    expect(fromMiddle).toEqual(fromFirst);
  });

  it("traz o gasto, o nível e marca hoje", () => {
    const expenses = new Map([
      ["2026-12-01", 1000],
      ["2026-12-02", 2000],
      ["2026-12-03", 3000],
      ["2026-12-15", 4000],
    ]);
    const byKey = new Map(
      days(buildCalendarWeeks("2026-12-01", expenses, "2026-12-15")).map(
        (day) => [day.dateKey, day],
      ),
    );

    expect(byKey.get("2026-12-01")).toMatchObject({
      day: 1,
      expenseCents: 1000,
      level: 1,
      isToday: false,
    });
    expect(byKey.get("2026-12-15")).toMatchObject({
      expenseCents: 4000,
      level: 4,
      isToday: true,
    });
    expect(byKey.get("2026-12-10")).toMatchObject({
      expenseCents: 0,
      level: 0,
    });
    expect([...byKey.values()].filter((day) => day.isToday)).toHaveLength(1);
  });

  it("os níveis só consideram os dias do próprio mês", () => {
    const expenses = new Map([
      ["2026-11-30", 999_999],
      ["2026-12-01", 100],
      ["2026-12-02", 200],
      ["2026-12-03", 300],
      ["2026-12-04", 400],
    ]);
    const levels = days(
      buildCalendarWeeks("2026-12-01", expenses, "2026-12-15"),
    )
      .filter((day) => day.expenseCents > 0)
      .map((day) => day.level);

    expect(levels).toEqual([1, 2, 3, 4]);
  });
});

describe("calendarDayLabel", () => {
  const day: CalendarDay = {
    dateKey: "2026-12-09",
    day: 9,
    expenseCents: 8590,
    level: 2,
    isToday: false,
  };

  it("data por extenso e o valor completo em R$", () => {
    expect(calendarDayLabel(day, false)).toBe(
      `quarta-feira, 9 de dezembro: ${formatBRL(8590)} em gastos`,
    );
  });

  it("com o olho ativo, não diz o valor", () => {
    const label = calendarDayLabel(day, true);
    expect(label).toBe("quarta-feira, 9 de dezembro: gastos com valor oculto");
    expect(label).not.toContain("85");
  });

  it("dia sem gasto", () => {
    expect(calendarDayLabel({ ...day, expenseCents: 0, level: 0 }, false)).toBe(
      "quarta-feira, 9 de dezembro: sem gastos",
    );
  });

  it("avisa quando é hoje", () => {
    expect(calendarDayLabel({ ...day, isToday: true }, false)).toContain(
      "9 de dezembro, hoje:",
    );
  });
});
