import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CATEGORY_COLORS, categoryColorClasses } from "../colors";
import { CATEGORY_ICONS, getCategoryIcon } from "../icons";
import { CategoryIcon } from "./category-icon";

describe("getCategoryIcon", () => {
  it("devolve o ícone pelo nome lucide", () => {
    expect(getCategoryIcon("shopping-cart")).toBe(
      CATEGORY_ICONS["shopping-cart"],
    );
  });

  it.each(["nao-existe", "", "constructor", "toString"])(
    "nome desconhecido (%j) cai na etiqueta",
    (name) => {
      expect(getCategoryIcon(name)).toBe(CATEGORY_ICONS.tag);
    },
  );
});

describe("categoryColorClasses", () => {
  it("devolve as classes do token", () => {
    expect(categoryColorClasses("orange")).toBe(CATEGORY_COLORS.orange);
  });

  it("todo token tem fundo e texto nos dois temas", () => {
    for (const [token, classes] of Object.entries(CATEGORY_COLORS)) {
      expect(classes, token).toMatch(new RegExp(`\\bbg-${token}-`));
      expect(classes, token).toMatch(new RegExp(`\\btext-${token}-`));
      expect(classes, token).toMatch(new RegExp(`\\bdark:bg-${token}-`));
      expect(classes, token).toMatch(new RegExp(`\\bdark:text-${token}-`));
    }
  });

  it.each(["#ff0000", "nao-existe", "", "__proto__"])(
    "token desconhecido (%j) cai no cinza",
    (color) => {
      expect(categoryColorClasses(color)).toBe(CATEGORY_COLORS.gray);
    },
  );
});

describe("<CategoryIcon>", () => {
  it("renderiza o ícone com a cor, escondido de leitores de tela", () => {
    const html = renderToStaticMarkup(
      <CategoryIcon icon="shopping-cart" color="lime" />,
    );

    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("lucide-shopping-cart");
    expect(html).toContain("bg-lime-500/15");
  });

  it("aceita classes extras (ex.: tamanho)", () => {
    const html = renderToStaticMarkup(
      <CategoryIcon icon="car" color="sky" className="size-12" />,
    );

    expect(html).toContain("size-12");
    expect(html).not.toMatch(/\bsize-9\b/);
  });

  it("ícone e cor desconhecidos caem na etiqueta cinza", () => {
    const html = renderToStaticMarkup(
      <CategoryIcon icon="nao-existe" color="nao-existe" />,
    );

    expect(html).toContain("lucide-tag");
    expect(html).toContain("bg-gray-500/15");
  });
});
