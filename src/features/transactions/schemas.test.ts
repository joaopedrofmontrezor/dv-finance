import { describe, expect, it } from "vitest";

import { digitsToCents } from "@/lib/money";

import {
  AMOUNT_CENTS_MAX,
  categorizeInputSchema,
  getFieldErrors,
  transactionInputSchema,
  type TransactionFormValues,
} from "./schemas";

const CATEGORY_ID = "6f1c1b7e-3f2a-4d5b-9c8e-1a2b3c4d5e6f";

const valid: TransactionFormValues = {
  type: "expense",
  amountCents: 2590,
  description: "Padaria",
  categoryId: CATEGORY_ID,
  date: "2026-12-10",
  nature: "variable",
  notes: "",
};

function parse(overrides: Partial<TransactionFormValues>) {
  return transactionInputSchema.safeParse({ ...valid, ...overrides });
}

function errorsOf(overrides: Partial<TransactionFormValues>) {
  const result = parse(overrides);
  if (result.success) throw new Error("esperava erro de validação");
  return getFieldErrors(result.error);
}

describe("transactionInputSchema", () => {
  it("aceita uma saída completa", () => {
    expect(parse({}).data).toEqual({ ...valid, notes: null });
  });

  describe("valor", () => {
    it.each([0, -100])("rejeita %i", (amountCents) => {
      expect(errorsOf({ amountCents }).amountCents).toBe(
        "Informe um valor maior que zero.",
      );
    });

    it("rejeita centavos fracionados", () => {
      expect(errorsOf({ amountCents: 25.9 }).amountCents).toBeDefined();
    });

    it("não tem o teto do Apple Pay", () => {
      expect(parse({ amountCents: 50_000_000 }).success).toBe(true);
    });

    it("aceita o maior valor que o campo deixa digitar", () => {
      const max = digitsToCents("9".repeat(30));
      expect(max).toBe(999_999_999);
      expect(parse({ amountCents: max }).success).toBe(true);
    });

    it("respeita o limite da coluna integer", () => {
      expect(parse({ amountCents: AMOUNT_CENTS_MAX }).success).toBe(true);
      expect(errorsOf({ amountCents: AMOUNT_CENTS_MAX + 1 }).amountCents).toBe(
        "Valor alto demais.",
      );
    });
  });

  describe("descrição", () => {
    it("tira espaços das pontas", () => {
      expect(parse({ description: "  Padaria  " }).data?.description).toBe(
        "Padaria",
      );
    });

    it("pode ficar vazia quando há categoria", () => {
      expect(parse({ description: "   " }).data?.description).toBe("");
    });

    it("é obrigatória sem categoria", () => {
      expect(errorsOf({ description: " ", categoryId: null }).description).toBe(
        "Informe a descrição ou escolha uma categoria.",
      );
    });

    it("aceita sem categoria quando há descrição", () => {
      expect(parse({ categoryId: null }).data?.categoryId).toBeNull();
    });

    it("tem no máximo 100 caracteres", () => {
      expect(parse({ description: "a".repeat(100) }).success).toBe(true);
      expect(
        errorsOf({ description: "a".repeat(101) }).description,
      ).toBeDefined();
    });
  });

  describe("fixo/variável", () => {
    it("é obrigatório em saída", () => {
      expect(errorsOf({ nature: null }).nature).toBe(
        "Escolha fixo ou variável.",
      );
    });

    it("é descartado em entrada", () => {
      expect(
        parse({ type: "income", nature: "fixed" }).data?.nature,
      ).toBeNull();
      expect(parse({ type: "income", nature: null }).success).toBe(true);
    });
  });

  it("rejeita data inválida", () => {
    expect(errorsOf({ date: "2026-02-30" }).date).toBe(
      "Informe uma data válida.",
    );
  });

  it("rejeita categoria que não é uuid", () => {
    expect(errorsOf({ categoryId: "food" }).categoryId).toBe(
      "Categoria inválida.",
    );
  });

  describe("observação", () => {
    it("vazia vira null", () => {
      expect(parse({ notes: "  " }).data?.notes).toBeNull();
    });

    it("tira espaços e limita a 500 caracteres", () => {
      expect(parse({ notes: " troco " }).data?.notes).toBe("troco");
      expect(errorsOf({ notes: "a".repeat(501) }).notes).toBeDefined();
    });
  });
});

describe("categorizeInputSchema", () => {
  const TRANSACTION_ID = "6f1c1b7e-3f2a-4d5b-9c8e-000000000001";

  it("aceita lançamento e categoria", () => {
    expect(
      categorizeInputSchema.safeParse({
        transactionId: TRANSACTION_ID,
        categoryId: CATEGORY_ID,
      }).success,
    ).toBe(true);
  });

  it.each([
    [{ transactionId: TRANSACTION_ID, categoryId: null }],
    [{ transactionId: TRANSACTION_ID }],
    [{ transactionId: "abc", categoryId: CATEGORY_ID }],
    [{ transactionId: TRANSACTION_ID, categoryId: "abc" }],
  ])("recusa categoria vazia ou ids inválidos: %j", (input) => {
    expect(categorizeInputSchema.safeParse(input).success).toBe(false);
  });
});
