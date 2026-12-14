import { describe, expect, it } from "vitest";

import {
  containsToday,
  countActiveFilters,
  EMPTY_FILTERS,
  parseStatementParams,
  shiftStatement,
  STATEMENT_MAX_LIMIT,
  STATEMENT_PAGE_SIZE,
  statementHref,
  UNCATEGORIZED,
  withCustomRange,
  withFilters,
  withMoreItems,
  withPeriod,
  withToday,
} from "./statement-params";

// 10:00 de 10/12/2026 em São Paulo.
const now = new Date("2026-12-10T13:00:00Z");
const CATEGORY_ID = "0b7d2f6e-1c1a-4c63-9b0e-2f8f4f6a9d11";

/** Lê a URL de volta, como a página faria. */
function roundTrip(href: string) {
  const url = new URL(href, "http://localhost");
  const params: Record<string, string> = {};
  url.searchParams.forEach((value, key) => (params[key] = value));
  return parseStatementParams(params, now);
}

describe("parseStatementParams", () => {
  it("sem parâmetros, é o mês atual sem filtros", () => {
    expect(parseStatementParams({}, now)).toEqual({
      period: "month",
      refKey: "2026-12-10",
      range: { startKey: "2026-12-01", endKey: "2026-12-31" },
      filters: EMPTY_FILTERS,
      limit: STATEMENT_PAGE_SIZE,
    });
  });

  it("usa 'hoje' de São Paulo perto da meia-noite UTC", () => {
    const lateNight = new Date("2027-01-01T02:30:00Z"); // 23:30 de 31/12 em SP
    expect(parseStatementParams({}, lateNight).range).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-31",
    });
  });

  it.each([
    ["dia", "day", { startKey: "2026-11-05", endKey: "2026-11-05" }],
    ["semana", "week", { startKey: "2026-11-02", endKey: "2026-11-08" }],
    ["mes", "month", { startKey: "2026-11-01", endKey: "2026-11-30" }],
    ["ano", "year", { startKey: "2026-01-01", endKey: "2026-12-31" }],
  ])("periodo=%s", (param, period, range) => {
    const state = parseStatementParams(
      { periodo: param, data: "2026-11-05" },
      now,
    );
    expect(state.period).toBe(period);
    expect(state.range).toEqual(range);
  });

  it("período ou data inválidos caem no padrão", () => {
    const state = parseStatementParams(
      { periodo: "quinzena", data: "2026-02-30" },
      now,
    );
    expect(state.period).toBe("month");
    expect(state.refKey).toBe("2026-12-10");
  });

  it("personalizado usa de/ate e desinverte", () => {
    const state = parseStatementParams(
      { periodo: "personalizado", de: "2026-12-10", ate: "2026-12-01" },
      now,
    );
    expect(state.period).toBe("custom");
    expect(state.range).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-10",
    });
  });

  it("personalizado com uma ponta só vira um dia", () => {
    const state = parseStatementParams(
      { periodo: "personalizado", de: "2026-12-03" },
      now,
    );
    expect(state.range).toEqual({
      startKey: "2026-12-03",
      endKey: "2026-12-03",
    });
  });

  it("personalizado sem datas válidas cai no mês atual", () => {
    const state = parseStatementParams(
      { periodo: "personalizado", de: "ontem" },
      now,
    );
    expect(state.period).toBe("month");
  });

  it("lê os filtros", () => {
    const state = parseStatementParams(
      {
        tipo: "saida",
        categoria: CATEGORY_ID,
        natureza: "fixo",
        busca: "  uber ",
      },
      now,
    );
    expect(state.filters).toEqual({
      type: "expense",
      category: CATEGORY_ID,
      nature: "fixed",
      search: "uber",
    });
  });

  it("categoria=sem é o filtro 'Sem categoria'", () => {
    expect(
      parseStatementParams({ categoria: "sem" }, now).filters.category,
    ).toBe(UNCATEGORIZED);
  });

  it("ignora filtros inválidos", () => {
    const state = parseStatementParams(
      { tipo: "income", categoria: "1 or 1=1", natureza: "x" },
      now,
    );
    expect(state.filters).toEqual(EMPTY_FILTERS);
  });

  it("corta a busca no tamanho de uma descrição", () => {
    const state = parseStatementParams({ busca: "a".repeat(300) }, now);
    expect(state.filters.search).toHaveLength(100);
  });

  it("usa o primeiro valor de parâmetros repetidos", () => {
    expect(parseStatementParams({ periodo: ["ano", "dia"] }, now).period).toBe(
      "year",
    );
  });

  it.each([
    [undefined, 200],
    ["abc", 200],
    ["-400", 200],
    ["400", 400],
    ["401", 600],
    ["999999", STATEMENT_MAX_LIMIT],
  ])("limite=%s → %i", (limite, expected) => {
    expect(parseStatementParams({ limite }, now).limit).toBe(expected);
  });
});

describe("statementHref", () => {
  it("período fixo leva periodo e data", () => {
    expect(statementHref(parseStatementParams({}, now))).toBe(
      "/extrato?periodo=mes&data=2026-12-10",
    );
  });

  it("personalizado leva de e ate", () => {
    const state = parseStatementParams(
      { periodo: "personalizado", de: "2026-12-01", ate: "2026-12-10" },
      now,
    );
    expect(statementHref(state)).toBe(
      "/extrato?periodo=personalizado&de=2026-12-01&ate=2026-12-10",
    );
  });

  it("filtros e limite vão e voltam pela URL", () => {
    const state = withMoreItems(
      withFilters(parseStatementParams({ periodo: "semana" }, now), {
        type: "expense",
        category: UNCATEGORIZED,
        nature: "variable",
        search: "pão & café",
      }),
    );
    const href = statementHref(state);
    expect(href).toContain("categoria=sem");
    expect(roundTrip(href)).toEqual(state);
  });
});

describe("withPeriod", () => {
  it("se hoje está no período da tela, usa hoje", () => {
    const month = parseStatementParams({}, now);
    expect(withPeriod(month, "day", now).range).toEqual({
      startKey: "2026-12-10",
      endKey: "2026-12-10",
    });
  });

  it("senão, usa o primeiro dia do período da tela", () => {
    const november = parseStatementParams({ data: "2026-11-20" }, now);
    expect(withPeriod(november, "week", now).range).toEqual({
      startKey: "2026-10-26",
      endKey: "2026-11-01",
    });
  });

  it("personalizado começa igual ao período da tela", () => {
    const week = parseStatementParams({ periodo: "semana" }, now);
    const custom = withPeriod(week, "custom", now);
    expect(custom.period).toBe("custom");
    expect(custom.range).toEqual(week.range);
  });

  it("mantém os filtros e volta ao primeiro lote", () => {
    const state = withMoreItems(
      withFilters(parseStatementParams({}, now), { type: "expense" }),
    );
    const next = withPeriod(state, "year", now);
    expect(next.filters.type).toBe("expense");
    expect(next.limit).toBe(STATEMENT_PAGE_SIZE);
  });
});

describe("shiftStatement", () => {
  it("anda o período fixo", () => {
    const month = parseStatementParams({}, now);
    expect(shiftStatement(month, 1).range).toEqual({
      startKey: "2027-01-01",
      endKey: "2027-01-31",
    });
    expect(shiftStatement(month, -1).range).toEqual({
      startKey: "2026-11-01",
      endKey: "2026-11-30",
    });
  });

  it("anda o personalizado pelo mesmo número de dias", () => {
    const custom = withCustomRange(
      parseStatementParams({}, now),
      "2026-12-01",
      "2026-12-10",
    );
    expect(shiftStatement(custom, 1).range).toEqual({
      startKey: "2026-12-11",
      endKey: "2026-12-20",
    });
  });
});

describe("withFilters", () => {
  it("escolher Entradas limpa o fixo/variável", () => {
    const state = withFilters(parseStatementParams({}, now), {
      nature: "fixed",
    });
    expect(withFilters(state, { type: "income" }).filters.nature).toBeNull();
  });

  it("volta ao primeiro lote", () => {
    const state = withMoreItems(parseStatementParams({}, now));
    expect(withFilters(state, { search: "uber" }).limit).toBe(
      STATEMENT_PAGE_SIZE,
    );
  });
});

describe("containsToday", () => {
  it("o período atual contém hoje", () => {
    expect(containsToday(parseStatementParams({}, now), now)).toBe(true);
    expect(
      containsToday(parseStatementParams({ periodo: "dia" }, now), now),
    ).toBe(true);
  });

  it("outro período não contém hoje", () => {
    const november = parseStatementParams({ data: "2026-11-10" }, now);
    expect(containsToday(november, now)).toBe(false);
  });

  it("as pontas contam", () => {
    const endsToday = withCustomRange(
      parseStatementParams({}, now),
      "2026-12-01",
      "2026-12-10",
    );
    const startsToday = withCustomRange(endsToday, "2026-12-10", "2026-12-20");
    const endsYesterday = withCustomRange(
      endsToday,
      "2026-12-01",
      "2026-12-09",
    );
    expect(containsToday(endsToday, now)).toBe(true);
    expect(containsToday(startsToday, now)).toBe(true);
    expect(containsToday(endsYesterday, now)).toBe(false);
  });

  it("usa 'hoje' de São Paulo perto da meia-noite UTC", () => {
    // 23:30 de 31/12 em São Paulo: ainda é dezembro.
    const lateNight = new Date("2027-01-01T02:30:00Z");
    const december = parseStatementParams({ data: "2026-12-15" }, lateNight);
    expect(containsToday(december, lateNight)).toBe(true);
  });
});

describe("withToday", () => {
  it.each([
    ["dia", "day", { startKey: "2026-12-10", endKey: "2026-12-10" }],
    ["semana", "week", { startKey: "2026-12-07", endKey: "2026-12-13" }],
    ["mes", "month", { startKey: "2026-12-01", endKey: "2026-12-31" }],
    ["ano", "year", { startKey: "2026-01-01", endKey: "2026-12-31" }],
  ])("periodo=%s volta ao período de hoje", (param, period, range) => {
    const past = parseStatementParams(
      { periodo: param, data: "2024-03-15" },
      now,
    );
    const today = withToday(past, now);
    expect(today.period).toBe(period);
    expect(today.refKey).toBe("2026-12-10");
    expect(today.range).toEqual(range);
    expect(containsToday(today, now)).toBe(true);
  });

  it("personalizado mantém o número de dias e termina hoje", () => {
    const custom = withCustomRange(
      parseStatementParams({}, now),
      "2026-10-01",
      "2026-10-10",
    );
    const today = withToday(custom, now);
    expect(today.period).toBe("custom");
    expect(today.range).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-10",
    });
  });

  it("personalizado de um dia vira hoje", () => {
    const custom = withCustomRange(
      parseStatementParams({}, now),
      "2026-12-25",
      "2026-12-25",
    );
    expect(withToday(custom, now).range).toEqual({
      startKey: "2026-12-10",
      endKey: "2026-12-10",
    });
  });

  it("mantém os filtros e volta ao primeiro lote", () => {
    const state = withMoreItems(
      withFilters(parseStatementParams({ data: "2026-01-05" }, now), {
        type: "expense",
        category: UNCATEGORIZED,
        search: "uber",
      }),
    );
    const today = withToday(state, now);
    expect(today.filters).toEqual(state.filters);
    expect(today.limit).toBe(STATEMENT_PAGE_SIZE);
  });

  it("vira URL com o tipo de período e os filtros", () => {
    const state = withFilters(
      parseStatementParams({ periodo: "semana", data: "2026-11-02" }, now),
      { type: "income" },
    );
    expect(statementHref(withToday(state, now))).toBe(
      "/extrato?periodo=semana&data=2026-12-10&tipo=entrada",
    );
  });
});

describe("withMoreItems", () => {
  it("soma um lote, até o teto", () => {
    const state = parseStatementParams({}, now);
    expect(withMoreItems(state).limit).toBe(400);
    expect(withMoreItems({ ...state, limit: STATEMENT_MAX_LIMIT }).limit).toBe(
      STATEMENT_MAX_LIMIT,
    );
  });
});

describe("countActiveFilters", () => {
  it("conta tipo, categoria e fixo/variável, sem a busca", () => {
    expect(countActiveFilters(EMPTY_FILTERS)).toBe(0);
    expect(
      countActiveFilters({
        type: "expense",
        category: UNCATEGORIZED,
        nature: null,
        search: "uber",
      }),
    ).toBe(2);
  });
});
