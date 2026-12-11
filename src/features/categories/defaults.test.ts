import { describe, expect, it } from "vitest";

import { isCategoryColor } from "./colors";
import { DEFAULT_CATEGORIES, OTHER_CATEGORY_KEYS } from "./defaults";
import { isCategoryIconName } from "./icons";

const byType = (type: "income" | "expense") =>
  DEFAULT_CATEGORIES.filter((category) => category.type === type).map(
    ({ key, name, icon }) => [key, name, icon],
  );

describe("DEFAULT_CATEGORIES", () => {
  it("tem as saídas do SPEC §7, na ordem", () => {
    expect(byType("expense")).toEqual([
      ["food", "Alimentação", "utensils"],
      ["groceries", "Mercado", "shopping-cart"],
      ["transport", "Transporte", "car"],
      ["housing", "Moradia", "house"],
      ["bills", "Contas", "receipt"],
      ["health", "Saúde", "heart-pulse"],
      ["subscriptions", "Assinaturas", "repeat"],
      ["leisure", "Lazer", "party-popper"],
      ["shopping", "Compras", "shopping-bag"],
      ["education", "Educação", "graduation-cap"],
      ["personal_care", "Cuidados pessoais", "sparkles"],
      ["pets", "Pets", "paw-print"],
      ["travel", "Viagem", "plane"],
      ["taxes", "Impostos e taxas", "landmark"],
      ["other_expense", "Outros", "ellipsis"],
    ]);
  });

  it("tem as entradas do SPEC §7, na ordem", () => {
    expect(byType("income")).toEqual([
      ["salary", "Salário", "briefcase"],
      ["freelance", "Freelance", "laptop"],
      ["investments", "Rendimentos", "trending-up"],
      ["refund", "Reembolso", "undo-2"],
      ["other_income", "Outros", "ellipsis"],
    ]);
  });

  it("não repete key (índice único por usuário e key)", () => {
    const keys = DEFAULT_CATEGORIES.map((category) => category.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("não repete nome no mesmo tipo, ignorando maiúsculas (índice único)", () => {
    const names = DEFAULT_CATEGORIES.map(
      ({ type, name }) => `${type}:${name.toLowerCase()}`,
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it("grava nomes sem espaços nas pontas e não vazios (check do banco)", () => {
    for (const { name } of DEFAULT_CATEGORIES) {
      expect(name).toBe(name.trim());
      expect(name).not.toBe("");
    }
  });

  it("usa só ícones do mapa e cores da paleta", () => {
    for (const { icon, color } of DEFAULT_CATEGORIES) {
      expect(isCategoryIconName(icon), icon).toBe(true);
      expect(isCategoryColor(color), color).toBe(true);
    }
  });

  it("não repete cor no mesmo tipo", () => {
    for (const type of ["income", "expense"] as const) {
      const colors = DEFAULT_CATEGORIES.filter((c) => c.type === type).map(
        (c) => c.color,
      );
      expect(new Set(colors).size, type).toBe(colors.length);
    }
  });

  it("as keys de 'Outros' existem, uma por tipo", () => {
    const others = DEFAULT_CATEGORIES.filter((c) =>
      OTHER_CATEGORY_KEYS.includes(c.key),
    );
    expect(others.map((c) => [c.type, c.name])).toEqual([
      ["expense", "Outros"],
      ["income", "Outros"],
    ]);
  });
});
