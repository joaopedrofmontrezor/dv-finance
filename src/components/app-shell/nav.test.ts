import { describe, expect, it } from "vitest";

import { APP_NAME, getActiveScreen, getScreenTitle } from "./nav";

describe("getActiveScreen", () => {
  it.each([
    ["/", "/"],
    ["/extrato", "/extrato"],
    ["/a-categorizar", "/a-categorizar"],
    ["/relatorios", "/relatorios"],
    ["/metas", "/metas"],
    ["/ajustes", "/ajustes"],
  ])("casa a rota exata %s", (pathname, expected) => {
    expect(getActiveScreen(pathname)).toBe(expected);
  });

  it("casa subrotas com a tela de origem", () => {
    expect(getActiveScreen("/extrato/123")).toBe("/extrato");
    expect(getActiveScreen("/ajustes/tokens/novo")).toBe("/ajustes");
  });

  it("ignora a barra no fim", () => {
    expect(getActiveScreen("/metas/")).toBe("/metas");
  });

  it("não casa prefixos que não são subrotas", () => {
    expect(getActiveScreen("/extratos")).toBeNull();
    expect(getActiveScreen("/metasx")).toBeNull();
  });

  it("a raiz só casa com /", () => {
    expect(getActiveScreen("/qualquer")).toBeNull();
  });
});

describe("getScreenTitle", () => {
  it("devolve o título da tela", () => {
    expect(getScreenTitle("/")).toBe("Início");
    expect(getScreenTitle("/relatorios")).toBe("Relatórios");
    expect(getScreenTitle("/extrato/123")).toBe("Extrato");
    expect(getScreenTitle("/a-categorizar")).toBe("A categorizar");
  });

  it("cai no nome do app fora das telas conhecidas", () => {
    expect(getScreenTitle("/desconhecida")).toBe(APP_NAME);
  });
});
