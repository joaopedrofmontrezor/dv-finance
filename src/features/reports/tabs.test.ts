import { describe, expect, it } from "vitest";

import { getActiveReportTab } from "./tabs";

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
