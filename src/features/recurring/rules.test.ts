import { describe, expect, it } from "vitest";

import {
  recurrenceKey,
  sortRecurringRules,
  toGeneratedTransaction,
  toRuleColumns,
} from "./rules";
import { recurringRuleInputSchema } from "./schemas";

const RULE_ID = "1b2c3d4e-5f60-4718-9a0b-c1d2e3f4a5b6";
const CATEGORY_ID = "8f9c2b1e-4a5d-4c3b-9e7f-1a2b3c4d5e6f";

const input = recurringRuleInputSchema.parse({
  type: "expense",
  amountCents: 150000,
  description: "",
  categoryId: CATEGORY_ID,
  nature: "fixed",
  frequency: "monthly",
  startDate: "2026-11-10",
  endDate: "",
});

describe("toRuleColumns", () => {
  it("descrição vazia vira o nome da categoria", () => {
    expect(toRuleColumns(input, "Moradia").description).toBe("Moradia");
  });

  it("editar não mexe no que já foi gerado: sem lastGeneratedOn nem active", () => {
    // Mudar o valor ou a data de início grava só estas colunas na regra; a
    // última ocorrência gerada continua a mesma, e nada é recriado
    // (ver `dueOccurrences` em occurrences.test.ts).
    const columns = toRuleColumns(
      { ...input, amountCents: 175000, startDate: "2026-06-05" },
      "Moradia",
    );
    expect(columns).not.toHaveProperty("lastGeneratedOn");
    expect(columns).not.toHaveProperty("active");
    expect(columns).not.toHaveProperty("userId");
    expect(columns.amountCents).toBe(175000);
    expect(columns.startDate).toBe("2026-06-05");
  });
});

describe("toGeneratedTransaction", () => {
  it("lançamento recorrente às 12:00 de São Paulo, com a chave de idempotência", () => {
    const transaction = toGeneratedTransaction(
      {
        id: RULE_ID,
        userId: "user-1",
        type: "expense",
        amountCents: 150000,
        description: "Aluguel",
        categoryId: CATEGORY_ID,
        nature: "fixed",
      },
      "2026-12-10",
    );
    expect(transaction).toEqual({
      userId: "user-1",
      type: "expense",
      amountCents: 150000,
      description: "Aluguel",
      categoryId: CATEGORY_ID,
      nature: "fixed",
      occurredAt: new Date("2026-12-10T15:00:00.000Z"),
      source: "recurring",
      recurringRuleId: RULE_ID,
      recurrenceKey: `${RULE_ID}:2026-12-10`,
    });
  });
});

describe("recurrenceKey", () => {
  it("regra e dia", () => {
    expect(recurrenceKey(RULE_ID, "2026-01-31")).toBe(`${RULE_ID}:2026-01-31`);
  });
});

describe("sortRecurringRules", () => {
  it("ativas primeiro, depois por descrição sem ligar para acentos e maiúsculas", () => {
    const sorted = sortRecurringRules([
      { active: false, description: "Academia" },
      { active: true, description: "salário" },
      { active: true, description: "Água" },
      { active: true, description: "Aluguel" },
    ]);
    expect(sorted.map((rule) => rule.description)).toEqual([
      "Água",
      "Aluguel",
      "salário",
      "Academia",
    ]);
  });
});
