import { describe, expect, it } from "vitest";

import { CATEGORY_COLOR_LABELS, CATEGORY_COLOR_NAMES } from "./colors";
import { CATEGORY_ICON_LABELS, CATEGORY_ICON_NAMES } from "./icons";
import {
  CATEGORY_NAME_MAX_LENGTH,
  categoryIdSchema,
  categoryInputSchema,
  getCategoryFieldErrors,
  newCategoryInputSchema,
} from "./schemas";

const valid = {
  type: "expense",
  name: "Academia",
  icon: "dumbbell",
  color: "teal",
} as const;

function errorsOf(values: unknown) {
  const result = newCategoryInputSchema.safeParse(values);
  if (result.success) throw new Error("esperava erro");
  return getCategoryFieldErrors(result.error);
}

describe("newCategoryInputSchema", () => {
  it("aceita uma categoria válida", () => {
    expect(newCategoryInputSchema.parse(valid)).toEqual(valid);
  });

  it("tira os espaços das pontas do nome", () => {
    expect(
      newCategoryInputSchema.parse({ ...valid, name: "  Academia  " }).name,
    ).toBe("Academia");
  });

  it.each(["", "   "])("recusa nome vazio (%j)", (name) => {
    expect(errorsOf({ ...valid, name })).toEqual({ name: "Informe o nome." });
  });

  it("aceita o nome no limite e recusa acima dele", () => {
    const atLimit = "a".repeat(CATEGORY_NAME_MAX_LENGTH);
    expect(newCategoryInputSchema.parse({ ...valid, name: atLimit }).name).toBe(
      atLimit,
    );
    expect(errorsOf({ ...valid, name: `${atLimit}a` }).name).toMatch(
      /no máximo 40 caracteres/,
    );
  });

  it("conta o limite depois de tirar os espaços", () => {
    const name = ` ${"a".repeat(CATEGORY_NAME_MAX_LENGTH)} `;
    expect(newCategoryInputSchema.safeParse({ ...valid, name }).success).toBe(
      true,
    );
  });

  it.each(["nao-existe", "Utensils", "", "constructor"])(
    "recusa ícone fora da lista (%j)",
    (icon) => {
      expect(errorsOf({ ...valid, icon })).toEqual({
        icon: "Escolha um ícone da lista.",
      });
    },
  );

  it.each(["#ff0000", "Orange", "", "__proto__"])(
    "recusa cor fora da paleta (%j)",
    (color) => {
      expect(errorsOf({ ...valid, color })).toEqual({
        color: "Escolha uma cor da paleta.",
      });
    },
  );

  it("recusa tipo desconhecido", () => {
    expect(errorsOf({ ...valid, type: "transfer" })).toEqual({
      type: "Escolha saída ou entrada.",
    });
  });

  it("junta os erros de vários campos", () => {
    expect(Object.keys(errorsOf({ type: "x", name: "", icon: 1 }))).toEqual(
      expect.arrayContaining(["type", "name", "icon", "color"]),
    );
  });
});

describe("categoryInputSchema (edição)", () => {
  it("descarta o tipo: na edição ele não muda", () => {
    expect(categoryInputSchema.parse(valid)).toEqual({
      name: "Academia",
      icon: "dumbbell",
      color: "teal",
    });
  });
});

describe("categoryIdSchema", () => {
  it("aceita uuid e recusa o resto", () => {
    expect(
      categoryIdSchema.safeParse("0b7e7c3e-5a43-4a8e-9d3f-2f6f1f2c8a10")
        .success,
    ).toBe(true);
    expect(categoryIdSchema.safeParse("1").success).toBe(false);
    expect(categoryIdSchema.safeParse(null).success).toBe(false);
  });
});

describe("listas de escolha", () => {
  it("tem cerca de 40 ícones, sem repetir", () => {
    expect(CATEGORY_ICON_NAMES.length).toBeGreaterThanOrEqual(38);
    expect(CATEGORY_ICON_NAMES.length).toBeLessThanOrEqual(45);
    expect(new Set(CATEGORY_ICON_NAMES).size).toBe(CATEGORY_ICON_NAMES.length);
  });

  it("todo ícone e toda cor têm nome em pt-BR", () => {
    for (const icon of CATEGORY_ICON_NAMES) {
      expect(CATEGORY_ICON_LABELS[icon], icon).toBeTruthy();
    }
    for (const color of CATEGORY_COLOR_NAMES) {
      expect(CATEGORY_COLOR_LABELS[color], color).toBeTruthy();
    }
  });
});
