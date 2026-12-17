import { describe, expect, it } from "vitest";

import {
  getActiveReportTab,
  reportTabHref,
  reportTabLinks,
  selectedReportMonth,
} from "./tabs";

const params = (query: string) => new URLSearchParams(query);

describe("getActiveReportTab", () => {
  it.each([
    ["/relatorios", "/relatorios"],
    ["/relatorios/entradas-saidas", "/relatorios/entradas-saidas"],
    ["/relatorios/mensal", "/relatorios/mensal"],
  ])("casa a aba %s", (pathname, expected) => {
    expect(getActiveReportTab(pathname)).toBe(expected);
  });

  it("ignora a barra no fim", () => {
    expect(getActiveReportTab("/relatorios/mensal/")).toBe(
      "/relatorios/mensal",
    );
  });

  it("o Calendário não casa com as subrotas das outras abas", () => {
    expect(getActiveReportTab("/relatorios/outra")).toBeNull();
  });
});

describe("selectedReportMonth", () => {
  it("lê ?mes= no Calendário e no Mensal", () => {
    expect(selectedReportMonth("/relatorios", params("mes=2026-03"))).toBe(
      "2026-03-01",
    );
    expect(
      selectedReportMonth("/relatorios/mensal", params("mes=2025-12")),
    ).toBe("2025-12-01");
  });

  it("lê ?mes= no diário do Entradas x Saídas", () => {
    expect(
      selectedReportMonth(
        "/relatorios/entradas-saidas",
        params("modo=diario&mes=2026-05"),
      ),
    ).toBe("2026-05-01");
  });

  it("lê ?ate= (último mês da janela) no mensal do Entradas x Saídas", () => {
    expect(
      selectedReportMonth(
        "/relatorios/entradas-saidas",
        params("meses=12&ate=2026-08"),
      ),
    ).toBe("2026-08-01");
  });

  it("no mensal do Entradas x Saídas, ignora ?mes=", () => {
    expect(
      selectedReportMonth("/relatorios/entradas-saidas", params("mes=2026-08")),
    ).toBeNull();
  });

  it.each(["", "mes=", "mes=2026-13", "mes=2026-3", "mes=abc", "ate=2026-01"])(
    "sem mês válido no Calendário (%s), null",
    (query) => {
      expect(selectedReportMonth("/relatorios", params(query))).toBeNull();
    },
  );

  it("fora das abas, null", () => {
    expect(selectedReportMonth(null, params("mes=2026-03"))).toBeNull();
  });
});

describe("reportTabHref", () => {
  it("leva o mês para cada aba; o Entradas x Saídas abre no diário", () => {
    expect(reportTabHref("/relatorios", "2026-03-01")).toBe(
      "/relatorios?mes=2026-03",
    );
    expect(reportTabHref("/relatorios/entradas-saidas", "2026-03-01")).toBe(
      "/relatorios/entradas-saidas?modo=diario&mes=2026-03",
    );
    expect(reportTabHref("/relatorios/mensal", "2026-03-01")).toBe(
      "/relatorios/mensal?mes=2026-03",
    );
  });

  it("sem mês, o link vai sem parâmetro", () => {
    expect(reportTabHref("/relatorios", null)).toBe("/relatorios");
    expect(reportTabHref("/relatorios/entradas-saidas", null)).toBe(
      "/relatorios/entradas-saidas",
    );
    expect(reportTabHref("/relatorios/mensal", null)).toBe(
      "/relatorios/mensal",
    );
  });
});

describe("reportTabLinks", () => {
  const hrefs = (pathname: string, query: string) =>
    reportTabLinks(pathname, params(query)).map((link) => link.href);

  it("do Calendário, as outras abas abrem no mesmo mês", () => {
    expect(hrefs("/relatorios", "mes=2026-03")).toEqual([
      "/relatorios?mes=2026-03",
      "/relatorios/entradas-saidas?modo=diario&mes=2026-03",
      "/relatorios/mensal?mes=2026-03",
    ]);
  });

  it("do mensal do Entradas x Saídas, leva o último mês da janela e mantém a URL da aba atual", () => {
    expect(
      hrefs("/relatorios/entradas-saidas", "meses=12&ate=2026-08"),
    ).toEqual([
      "/relatorios?mes=2026-08",
      "/relatorios/entradas-saidas?meses=12&ate=2026-08",
      "/relatorios/mensal?mes=2026-08",
    ]);
  });

  it("sem mês na URL, todos os links vão sem parâmetro", () => {
    expect(hrefs("/relatorios/mensal", "")).toEqual([
      "/relatorios",
      "/relatorios/entradas-saidas",
      "/relatorios/mensal",
    ]);
  });

  it("marca só a aba atual", () => {
    expect(
      reportTabLinks("/relatorios/mensal/", params("")).map(
        (link) => link.isActive,
      ),
    ).toEqual([false, false, true]);
  });
});
