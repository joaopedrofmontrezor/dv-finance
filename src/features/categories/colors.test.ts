import { describe, expect, it } from "vitest";

import {
  CATEGORY_COLOR_NAMES,
  categoryChartColorClass,
  categoryColorClasses,
} from "./colors";

describe("categoryColorClasses", () => {
  it("token desconhecido cai no cinza", () => {
    expect(categoryColorClasses("magenta")).toBe(categoryColorClasses("gray"));
  });
});

describe("categoryChartColorClass", () => {
  it("fica só com a cor do texto, no claro e no escuro", () => {
    expect(categoryChartColorClass("orange")).toBe(
      "text-orange-600 dark:text-orange-400",
    );
  });

  it.each(CATEGORY_COLOR_NAMES)(
    "%s tem cor de texto e nenhum fundo",
    (color) => {
      const classes = categoryChartColorClass(color).split(" ");
      expect(classes).toHaveLength(2);
      expect(classes.some((name) => name.includes("bg-"))).toBe(false);
    },
  );

  it("token desconhecido cai no cinza", () => {
    expect(categoryChartColorClass("magenta")).toBe(
      categoryChartColorClass("gray"),
    );
  });
});
