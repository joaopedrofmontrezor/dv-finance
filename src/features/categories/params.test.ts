import { describe, expect, it } from "vitest";

import { categoriesHref, parseCategoryTypeParam } from "./params";

describe("parseCategoryTypeParam", () => {
  it.each([
    ["entrada", "income"],
    ["saida", "expense"],
    [undefined, "expense"],
    ["", "expense"],
    ["income", "expense"],
    ["ENTRADA", "expense"],
    [["entrada", "saida"], "income"],
    [[], "expense"],
  ] as const)("%j → %s", (value, expected) => {
    expect(parseCategoryTypeParam(value as string | string[] | undefined)).toBe(
      expected,
    );
  });
});

describe("categoriesHref", () => {
  it("saídas é o padrão, sem query", () => {
    expect(categoriesHref("expense")).toBe("/ajustes/categorias");
  });

  it("entradas vão na query, em pt-BR", () => {
    expect(categoriesHref("income")).toBe("/ajustes/categorias?tipo=entrada");
  });

  it("ida e volta", () => {
    for (const type of ["expense", "income"] as const) {
      const tipo = new URL(categoriesHref(type), "http://x").searchParams.get(
        "tipo",
      );
      expect(parseCategoryTypeParam(tipo ?? undefined)).toBe(type);
    }
  });
});
