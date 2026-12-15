import { describe, expect, it } from "vitest";

import { categoryStatementHref, dayStatementHref } from "./links";

describe("categoryStatementHref", () => {
  const categoryId = "0b6f3c1e-8a3d-4f6e-9c2a-5d7e8f9a0b1c";

  it("abre o extrato do mês filtrado pela categoria", () => {
    expect(categoryStatementHref(categoryId, "2026-12-15")).toBe(
      `/extrato?periodo=mes&data=2026-12-15&categoria=${categoryId}`,
    );
  });

  it("aceita qualquer dia do mês (o relatório mensal usa o dia 1)", () => {
    expect(categoryStatementHref(categoryId, "2026-11-01")).toBe(
      `/extrato?periodo=mes&data=2026-11-01&categoria=${categoryId}`,
    );
  });

  it("categoria não filtra o tipo (ela já é de saída)", () => {
    expect(categoryStatementHref(categoryId, "2026-12-15")).not.toContain(
      "tipo=",
    );
  });

  it('"A categorizar" filtra só as saídas sem categoria', () => {
    expect(categoryStatementHref(null, "2026-12-15")).toBe(
      "/extrato?periodo=mes&data=2026-12-15&tipo=saida&categoria=sem",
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
