import { describe, expect, it } from "vitest";

import { barWidthPercent, MIN_BAR_WIDTH } from "./bars";

describe("barWidthPercent", () => {
  it("a maior ocupa a largura toda", () => {
    expect(barWidthPercent(300_00, 300_00)).toBe(100);
  });

  it("as outras são proporcionais à maior, arredondadas", () => {
    expect(barWidthPercent(150_00, 300_00)).toBe(50);
    expect(barWidthPercent(100_00, 300_00)).toBe(33);
  });

  it("valor muito pequeno fica com a largura mínima", () => {
    expect(barWidthPercent(1, 300_00)).toBe(MIN_BAR_WIDTH);
  });

  it("zero ou sem maior não tem barra", () => {
    expect(barWidthPercent(0, 300_00)).toBe(0);
    expect(barWidthPercent(10_00, 0)).toBe(0);
  });

  it("nunca passa de 100%", () => {
    expect(barWidthPercent(400_00, 300_00)).toBe(100);
  });
});
