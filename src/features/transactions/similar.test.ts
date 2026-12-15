import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  appliedToSimilarMessage,
  applyToSimilarQuestion,
  shouldOfferApplyToSimilar,
  similarUncategorizedConditions,
} from "./similar";

const SOURCE_ID = "6f1c2c1e-0000-4000-8000-000000000001";
const FOOD_ID = "6f1c2c1e-0000-4000-8000-0000000000aa";
const GROCERIES_ID = "6f1c2c1e-0000-4000-8000-0000000000bb";

describe("shouldOfferApplyToSimilar", () => {
  it("pergunta ao categorizar um lançamento com estabelecimento", () => {
    expect(
      shouldOfferApplyToSimilar({
        previousCategoryId: null,
        nextCategoryId: FOOD_ID,
        merchantNormalized: "padaria sao jose",
      }),
    ).toBe(true);
  });

  it("pergunta também ao trocar uma categoria por outra", () => {
    expect(
      shouldOfferApplyToSimilar({
        previousCategoryId: GROCERIES_ID,
        nextCategoryId: FOOD_ID,
        merchantNormalized: "padaria sao jose",
      }),
    ).toBe(true);
  });

  it("não pergunta quando a categoria não mudou (outro campo editado)", () => {
    expect(
      shouldOfferApplyToSimilar({
        previousCategoryId: FOOD_ID,
        nextCategoryId: FOOD_ID,
        merchantNormalized: "padaria sao jose",
      }),
    ).toBe(false);
  });

  it("não pergunta ao tirar a categoria", () => {
    expect(
      shouldOfferApplyToSimilar({
        previousCategoryId: FOOD_ID,
        nextCategoryId: null,
        merchantNormalized: "padaria sao jose",
      }),
    ).toBe(false);
  });

  it.each([null, "", "   "])(
    "não pergunta sem estabelecimento (%j), como nos manuais",
    (merchantNormalized) => {
      expect(
        shouldOfferApplyToSimilar({
          previousCategoryId: null,
          nextCategoryId: FOOD_ID,
          merchantNormalized,
        }),
      ).toBe(false);
    },
  );
});

describe("similarUncategorizedConditions", () => {
  const dialect = new PgDialect();

  function compile(merchantNormalized: string | null) {
    const condition = similarUncategorizedConditions("user-1", {
      id: SOURCE_ID,
      type: "expense",
      merchantNormalized,
    });
    return condition ? dialect.sqlToQuery(condition) : null;
  }

  it("só alcança lançamentos sem categoria: nunca os que já têm uma", () => {
    const query = compile("padaria sao jose")!;
    expect(query.sql).toContain(`"transactions"."category_id" is null`);
    // Nenhuma outra condição sobre a categoria que pudesse ampliar o alcance.
    expect(query.sql.match(/category_id/g)).toHaveLength(1);
    expect(query.sql).not.toMatch(/\bor\b/i);
  });

  it("filtra pelo usuário, estabelecimento e tipo, e deixa de fora o próprio lançamento", () => {
    const query = compile("padaria sao jose")!;
    expect(query.sql).toBe(
      [
        `("transactions"."user_id" = $1`,
        `"transactions"."merchant_normalized" = $2`,
        `"transactions"."type" = $3`,
        `"transactions"."category_id" is null`,
        `"transactions"."id" <> $4)`,
      ].join(" and "),
    );
    expect(query.params).toEqual([
      "user-1",
      "padaria sao jose",
      "expense",
      SOURCE_ID,
    ]);
  });

  it.each([null, "", "   "])(
    "sem estabelecimento (%j), não há o que reaplicar",
    (merchantNormalized) => {
      expect(compile(merchantNormalized)).toBeNull();
    },
  );
});

describe("applyToSimilarQuestion", () => {
  it("usa o singular para um lançamento", () => {
    expect(applyToSimilarQuestion(1, "Padaria São José")).toBe(
      "Aplicar a outro lançamento de Padaria São José?",
    );
  });

  it("usa o plural com a quantidade", () => {
    expect(applyToSimilarQuestion(3, "Padaria São José")).toBe(
      "Aplicar a outros 3 lançamentos de Padaria São José?",
    );
  });
});

describe("appliedToSimilarMessage", () => {
  it("concorda com a quantidade", () => {
    expect(appliedToSimilarMessage(1, "Alimentação")).toBe(
      "1 lançamento movido para Alimentação.",
    );
    expect(appliedToSimilarMessage(4, "Alimentação")).toBe(
      "4 lançamentos movidos para Alimentação.",
    );
  });
});
