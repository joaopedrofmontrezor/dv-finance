import { describe, expect, it } from "vitest";

import { AMOUNT_CENTS_MAX } from "@/features/transactions/schemas";

import {
  budgetCreateSchema,
  budgetUpdateSchema,
  getBudgetFieldErrors,
} from "./schemas";

const CATEGORY_ID = "0b6f1c1e-6d0a-4c4f-9a57-2f3c3c1d2e4f";

describe("budgetCreateSchema", () => {
  it("aceita categoria e limite positivo", () => {
    expect(
      budgetCreateSchema.parse({ categoryId: CATEGORY_ID, limitCents: 400_00 }),
    ).toEqual({ categoryId: CATEGORY_ID, limitCents: 400_00 });
  });

  it("exige a categoria", () => {
    const result = budgetCreateSchema.safeParse({
      categoryId: null,
      limitCents: 100,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(getBudgetFieldErrors(result.error)).toEqual({
        categoryId: "Escolha uma categoria.",
      });
    }
  });

  it("recusa limite zero, fracionado ou acima do integer do Postgres", () => {
    for (const limitCents of [0, -100, 10.5, AMOUNT_CENTS_MAX + 1]) {
      const result = budgetCreateSchema.safeParse({
        categoryId: CATEGORY_ID,
        limitCents,
      });
      expect(result.success).toBe(false);
    }
  });

  it("traz a mensagem do limite zero", () => {
    const result = budgetCreateSchema.safeParse({
      categoryId: CATEGORY_ID,
      limitCents: 0,
    });
    if (result.success) throw new Error("devia falhar");
    expect(getBudgetFieldErrors(result.error)).toEqual({
      limitCents: "Informe um limite maior que zero.",
    });
  });
});

describe("budgetUpdateSchema", () => {
  it("só valida o limite e descarta o resto", () => {
    expect(
      budgetUpdateSchema.parse({ limitCents: 50_00, categoryId: CATEGORY_ID }),
    ).toEqual({ limitCents: 50_00 });
  });
});
