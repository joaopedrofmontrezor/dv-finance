import { describe, expect, it } from "vitest";

import {
  balanceType,
  digitsToCents,
  formatBRL,
  formatCentsInput,
  formatCompactAmount,
  HIDDEN_MONEY,
  MONEY_INPUT_MAX_DIGITS,
  parseAmountToCents,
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

describe("parseAmountToCents", () => {
  // Exemplos do SPEC §5.4 e casos extras.
  it.each<[string | number, number]>([
    ["R$ 25,90", 2590],
    ["R$ 1.234,56", 123456],
    ["25.9", 2590],
    ["1,234.56", 123456],
    ["1.234", 123400],
    ["10", 1000],
    [25.9, 2590],
    [`R$${NBSP}25,90`, 2590],
    ["R$\u202f25,90", 2590],
    ["R$25,90", 2590],
    ["r$ 25,90", 2590],
    ["  R$ 25,90  ", 2590],
    ["BRL 25,90", 2590],
    ["25,90 BRL", 2590],
    ["0,01", 1],
    ["0,5", 50],
    ["1.234.567,89", 123456789],
    ["1,234,567.89", 123456789],
    ["25,900", 2590000],
    ["100.000,00", 10000000],
    [10, 1000],
    [0.01, 1],
    [0.1 + 0.2, 30],
    [1234.56, 123456],
  ])("%j → %i centavos", (input, cents) => {
    expect(parseAmountToCents(input)).toEqual({ ok: true, cents });
  });

  it.each<string | number>([
    "abc",
    "",
    "   ",
    "0",
    "0,00",
    "R$ 0,00",
    "R$",
    "-0",
    "-abc",
    ",50",
    "25,",
    "1..234",
    "1,,5",
    "+25",
    "25 reais",
    "R$ 25,90 abc",
    "--25",
    "-25-",
    "9999999999999999999",
    0,
    -0,
    25.999,
    0.001,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_VALUE,
  ])("%j → inválido", (input) => {
    expect(parseAmountToCents(input)).toEqual({ ok: false, error: "invalid" });
  });

  it.each<string | number>([
    "-R$ 25,90",
    "R$ -25,90",
    "-25,90",
    "25,90-",
    "R$ 25,90-",
    "\u221225,90",
    `-R$${NBSP}25,90`,
    -25.9,
    -0.01,
    -1,
  ])("%j → negativo", (input) => {
    expect(parseAmountToCents(input)).toEqual({
      ok: false,
      error: "negative",
    });
  });

  it.each([
    "US$ 12.00",
    "€ 8,50",
    "USD 12.00",
    "12.00 USD",
    "usd 12.00",
    "U$ 12,00",
    "$12.00",
    "£ 5.00",
    "¥ 1000",
    "EUR 8,50",
    "-US$ 12.00",
    "R$ 12,00 USD",
  ])("%j → moeda estrangeira", (input) => {
    expect(parseAmountToCents(input)).toEqual({
      ok: false,
      error: "foreign_currency",
    });
  });
});

describe("formatCompactAmount", () => {
  it.each([
    [8500, "85"],
    [8590, "86"],
    [8549, "85"],
    [8550, "86"],
    [100, "1"],
    [99_949, "999"],
  ])("abaixo de R$ 1.000, reais arredondados: %i → %s", (cents, expected) => {
    expect(formatCompactAmount(cents)).toBe(expected);
  });

  it("valor que não é zero mostra pelo menos 1", () => {
    expect(formatCompactAmount(1)).toBe("1");
    expect(formatCompactAmount(49)).toBe("1");
  });

  it("zero é 0", () => {
    expect(formatCompactAmount(0)).toBe("0");
  });

  it.each([
    [99_950, `1${NBSP}mil`],
    [100_000, `1${NBSP}mil`],
    [123_456, `1,2${NBSP}mil`],
    [1_234_567, `12${NBSP}mil`],
    [12_345_678, `123${NBSP}mil`],
    [150_000_000, `1,5${NBSP}mi`],
  ])("a partir de R$ 1.000, mil e mi: %i → %s", (cents, expected) => {
    expect(formatCompactAmount(cents)).toBe(expected);
  });

  it("não usa o prefixo R$", () => {
    expect(formatCompactAmount(123_456)).not.toContain("R$");
  });

  it("negativo leva o sinal", () => {
    expect(formatCompactAmount(-8590)).toBe("-86");
    expect(formatCompactAmount(-123_456)).toBe(`-1,2${NBSP}mil`);
  });

  it("rejeita valor que não é inteiro", () => {
    expect(() => formatCompactAmount(1.5)).toThrow(RangeError);
  });
});

describe("balanceType", () => {
  it("saldo positivo é entrada (verde)", () => {
    expect(balanceType(1)).toBe("income");
  });

  it("saldo negativo é saída (vermelho)", () => {
    expect(balanceType(-1)).toBe("expense");
  });

  it("saldo zero fica neutro", () => {
    expect(balanceType(0)).toBeUndefined();
  });
});
