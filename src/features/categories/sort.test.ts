import { describe, expect, it } from "vitest";

import { sortCategories } from "./sort";

const names = (list: { name: string }[]) => list.map((c) => c.name);

describe("sortCategories", () => {
  it("ordena alfabeticamente em pt-BR, sem diferenciar acentos nem maiúsculas", () => {
    const list = [
      { name: "Saúde", key: "health" },
      { name: "educação", key: null },
      { name: "Alimentação", key: "food" },
      { name: "Água", key: null },
      { name: "Sacolão", key: null },
    ];

    expect(names(sortCategories(list))).toEqual([
      "Água",
      "Alimentação",
      "educação",
      "Sacolão",
      "Saúde",
    ]);
  });

  it("deixa as categorias 'Outros' no fim, mesmo renomeadas", () => {
    const list = [
      { name: "Diversos", key: "other_expense" },
      { name: "Viagem", key: "travel" },
      { name: "Academia", key: null },
    ];

    expect(names(sortCategories(list))).toEqual([
      "Academia",
      "Viagem",
      "Diversos",
    ]);
  });

  it("uma categoria criada pelo usuário com nome 'Outros' não vai para o fim", () => {
    const list = [
      { name: "Viagem", key: "travel" },
      { name: "Outros", key: null },
      { name: "Outros", key: "other_income" },
    ];

    expect(sortCategories(list).map((c) => c.key)).toEqual([
      null,
      "travel",
      "other_income",
    ]);
  });

  it("não altera o array recebido", () => {
    const list = [
      { name: "B", key: null },
      { name: "A", key: null },
    ];
    sortCategories(list);
    expect(names(list)).toEqual(["B", "A"]);
  });
});
