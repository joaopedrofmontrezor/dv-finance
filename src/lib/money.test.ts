import { describe, expect, it } from "vitest";

import {
  digitsToCents,
  formatBRL,
  formatCentsInput,
  HIDDEN_MONEY,
  MONEY_INPUT_MAX_DIGITS,
} from "@/lib/money";

// O Intl usa espaço não separável entre o símbolo e o número.
const NBSP = " ";

describe("formatBRL", () => {
  it.each([
    [0, `R$${NBSP}0,00`],
    [1, `R$${NBSP}0,01`],
    [99, `R$${NBSP}0,99`],
    [2590, `R$${NBSP}25,90`],
    [100000, `R$${NBSP}1.000,00`],
    [123456, `R$${NBSP}1.234,56`],
    [10000000, `R$${NBSP}100.000,00`],
    [99999999999, `R$${NBSP}999.999.999,99`],
  ])("%i centavos → %s", (cents, expected) => {
    expect(formatBRL(cents)).toBe(expected);
  });

  it("formata valores negativos (ex.: saldo)", () => {
    expect(formatBRL(-2590)).toBe(`-R$${NBSP}25,90`);
  });

  it.each([25.9, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejeita valor que não é centavo inteiro: %s",
    (value) => {
      expect(() => formatBRL(value)).toThrow(RangeError);
    },
  );
});

describe("formatCentsInput", () => {
  it.each([
    [0, "0,00"],
    [5, "0,05"],
    [259, "2,59"],
    [2590, "25,90"],
    [123456, "1.234,56"],
    [99999999999, "999.999.999,99"],
    [-2590, "-25,90"],
  ])("%i → %s", (cents, expected) => {
    expect(formatCentsInput(cents)).toBe(expected);
  });

  it("rejeita valor que não é centavo inteiro", () => {
    expect(() => formatCentsInput(1.5)).toThrow(RangeError);
  });
});

describe("digitsToCents", () => {
  it.each([
    ["", 0],
    ["0", 0],
    ["0,00", 0],
    ["5", 5],
    ["2590", 2590],
    ["25,90", 2590],
    ["0,259", 259],
    ["25,9", 259],
    ["1.234,567", 1234567],
    ["R$ 1.234,56", 123456],
    ["abc", 0],
  ])("%j → %i", (text, expected) => {
    expect(digitsToCents(text)).toBe(expected);
  });

  it("simula a digitação de 2590, dígito a dígito", () => {
    let display = "";
    for (const key of "2590") {
      display = formatCentsInput(digitsToCents(display + key));
    }
    expect(display).toBe("25,90");
  });

  it("simula apagar o último dígito", () => {
    expect(formatCentsInput(digitsToCents("25,9"))).toBe("2,59");
    expect(formatCentsInput(digitsToCents("0,0"))).toBe("0,00");
  });

  it(`ignora dígitos além de ${MONEY_INPUT_MAX_DIGITS}`, () => {
    expect(digitsToCents("9.999.999,99")).toBe(999999999);
    expect(digitsToCents("9.999.999,991")).toBe(999999999);
    expect(digitsToCents("12.345.678,90")).toBe(123456789);
    expect(Number.isSafeInteger(digitsToCents("9".repeat(30)))).toBe(true);
  });
});

describe("HIDDEN_MONEY", () => {
  it("não contém dígitos", () => {
    expect(HIDDEN_MONEY).not.toMatch(/\d/);
  });
});
