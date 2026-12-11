import { describe, expect, it } from "vitest";

import {
  isCategoryAllowed,
  resolveDescription,
  resolveOccurredAt,
} from "./rules";

describe("resolveDescription", () => {
  it("usa a descrição digitada", () => {
    expect(resolveDescription("Pão francês", "Alimentação")).toBe(
      "Pão francês",
    );
  });

  it("vazia, usa o nome da categoria", () => {
    expect(resolveDescription("", "Alimentação")).toBe("Alimentação");
    expect(resolveDescription("   ", "Alimentação")).toBe("Alimentação");
  });

  it("sem descrição e sem categoria é erro", () => {
    expect(() => resolveDescription("", null)).toThrow();
  });
});

describe("resolveOccurredAt", () => {
  const now = new Date("2026-12-11T13:45:00Z"); // 10:45 de 11/12 em SP

  it("novo lançamento hoje grava o momento atual", () => {
    expect(resolveOccurredAt("2026-12-11", null, now)).toEqual(now);
  });

  it("novo lançamento em outro dia grava 12:00 de São Paulo", () => {
    expect(resolveOccurredAt("2026-12-09", null, now).toISOString()).toBe(
      "2026-12-09T15:00:00.000Z",
    );
  });

  it("edição sem mudar o dia mantém o horário", () => {
    const previous = new Date("2026-12-09T22:13:00Z"); // 19:13 de 09/12 em SP
    expect(resolveOccurredAt("2026-12-09", previous, now)).toBe(previous);
  });

  it("compara o dia no fuso de São Paulo", () => {
    const previous = new Date("2026-12-10T01:30:00Z"); // 22:30 de 09/12 em SP
    expect(resolveOccurredAt("2026-12-09", previous, now)).toBe(previous);
  });

  it("edição mudando o dia segue a regra de novo lançamento", () => {
    const previous = new Date("2026-12-09T22:13:00Z");
    expect(resolveOccurredAt("2026-12-11", previous, now)).toEqual(now);
    expect(resolveOccurredAt("2026-12-08", previous, now).toISOString()).toBe(
      "2026-12-08T15:00:00.000Z",
    );
  });
});

describe("isCategoryAllowed", () => {
  const active = { id: "a", type: "expense", archivedAt: null };
  const archived = { id: "b", type: "expense", archivedAt: new Date() };

  it("aceita categoria ativa do mesmo tipo", () => {
    expect(isCategoryAllowed(active, "expense")).toBe(true);
  });

  it("rejeita categoria de outro tipo", () => {
    expect(isCategoryAllowed(active, "income")).toBe(false);
  });

  it("rejeita categoria arquivada em novo lançamento", () => {
    expect(isCategoryAllowed(archived, "expense")).toBe(false);
  });

  it("aceita a categoria arquivada que o lançamento já tinha", () => {
    expect(isCategoryAllowed(archived, "expense", "b")).toBe(true);
    expect(isCategoryAllowed(archived, "expense", "a")).toBe(false);
  });
});
