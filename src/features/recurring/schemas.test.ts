import { describe, expect, it } from "vitest";

import {
  getRecurringFieldErrors,
  type RecurringRuleFormValues,
  recurringRuleInputSchema,
} from "./schemas";

const CATEGORY_ID = "8f9c2b1e-4a5d-4c3b-9e7f-1a2b3c4d5e6f";

const valid: RecurringRuleFormValues = {
  type: "expense",
  amountCents: 150000,
  description: "Aluguel",
  categoryId: CATEGORY_ID,
  nature: "fixed",
  frequency: "monthly",
  startDate: "2026-11-10",
  endDate: "",
};

function errorsOf(values: RecurringRuleFormValues) {
  const result = recurringRuleInputSchema.safeParse(values);
  if (result.success) return {};
  return getRecurringFieldErrors(result.error);
}

describe("recurringRuleInputSchema", () => {
  it("aceita uma regra válida e troca fim vazio por null", () => {
    const parsed = recurringRuleInputSchema.parse(valid);
    expect(parsed.endDate).toBeNull();
    expect(parsed.nature).toBe("fixed");
  });

  it("descarta fixo/variável nas entradas", () => {
    const parsed = recurringRuleInputSchema.parse({
      ...valid,
      type: "income",
      nature: "fixed",
    });
    expect(parsed.nature).toBeNull();
  });

  it("exige fixo/variável nas saídas", () => {
    expect(errorsOf({ ...valid, nature: null }).nature).toBe(
      "Escolha fixo ou variável.",
    );
  });

  it("valor precisa ser maior que zero", () => {
    expect(errorsOf({ ...valid, amountCents: 0 }).amountCents).toBe(
      "Informe um valor maior que zero.",
    );
  });

  it("descrição opcional só com categoria", () => {
    expect(errorsOf({ ...valid, description: "  " })).toEqual({});
    expect(
      errorsOf({ ...valid, description: "", categoryId: null }).description,
    ).toBe("Informe a descrição ou escolha uma categoria.");
  });

  it("exige data de início válida", () => {
    expect(errorsOf({ ...valid, startDate: "" }).startDate).toBe(
      "Informe a data de início.",
    );
    expect(errorsOf({ ...valid, startDate: "2026-02-30" }).startDate).toBe(
      "Informe a data de início.",
    );
  });

  it("fim não pode ser antes do início; no mesmo dia pode", () => {
    expect(errorsOf({ ...valid, endDate: "2026-11-09" }).endDate).toBe(
      "A data de fim não pode ser antes do início.",
    );
    expect(errorsOf({ ...valid, endDate: "2026-11-10" })).toEqual({});
  });

  it("recusa frequência desconhecida", () => {
    expect(
      errorsOf({
        ...valid,
        frequency: "daily" as RecurringRuleFormValues["frequency"],
      }).frequency,
    ).toBe("Escolha a frequência.");
  });
});
