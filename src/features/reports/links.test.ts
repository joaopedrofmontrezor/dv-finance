import { describe, expect, it } from "vitest";

import { categoryStatementHref, dayStatementHref } from "./links";

describe("categoryStatementHref", () => {
  // 15/12/2026 às 10:00 em São Paulo.
  const now = new Date("2026-12-15T13:00:00Z");
  const categoryId = "0b6f3c1e-8a3d-4f6e-9c2a-5d7e8f9a0b1c";

  it("abre o extrato do mês atual filtrado pela categoria", () => {
    expect(categoryStatementHref(categoryId, now)).toBe(
      `/extrato?periodo=mes&data=2026-12-15&categoria=${categoryId}`,
    );
  });

  it("categoria não filtra o tipo (ela já é de saída)", () => {
    expect(categoryStatementHref(categoryId, now)).not.toContain("tipo=");
  });

  it('"A categorizar" filtra só as saídas sem categoria', () => {
    expect(categoryStatementHref(null, now)).toBe(
      "/extrato?periodo=mes&data=2026-12-15&tipo=saida&categoria=sem",
    );
  });

  it('usa o "hoje" de São Paulo, não o de UTC', () => {
    // 01/01/2027 01:00 UTC ainda é 31/12/2026 em São Paulo.
    expect(categoryStatementHref(null, new Date("2027-01-01T01:00:00Z"))).toBe(
      "/extrato?periodo=mes&data=2026-12-31&tipo=saida&categoria=sem",
    );
  });
});

describe("dayStatementHref", () => {
  it("abre o extrato do dia, sem filtros", () => {
    expect(dayStatementHref("2026-11-03")).toBe(
      "/extrato?periodo=dia&data=2026-11-03",
    );
  });
});
