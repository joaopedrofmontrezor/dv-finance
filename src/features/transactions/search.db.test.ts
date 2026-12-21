import { beforeEach, describe, expect, it } from "vitest";

import { insertTransaction, insertUser } from "@/test/db/fixtures";

import { listStatementDayTotals, listStatementTransactions } from "./queries";

const DESCRIPTIONS = [
  "Alimentação",
  "AÇAÍ DO ZÉ",
  "Desconto de 100%",
  "Conta 1000",
  "nota_fiscal",
  "nota fiscal",
  "barra\\invertida",
];

let userId: string;

beforeEach(async () => {
  userId = (await insertUser()).id;
  for (const description of DESCRIPTIONS) {
    await insertTransaction(userId, { description, amountCents: 100 });
  }
});

function query(search: string) {
  return {
    range: { startKey: "2026-03-01", endKey: "2026-03-31" },
    filters: { type: null, category: null, nature: null, search },
  };
}

describe("busca do extrato", () => {
  it.each([
    ["sem acento encontra com acento", "alimentacao", ["Alimentação"]],
    ["com acento encontra com acento", "alimentação", ["Alimentação"]],
    ["com acento a mais também encontra", "contá", ["Conta 1000"]],
    ["maiúsculas acentuadas", "acai do ze", ["AÇAÍ DO ZÉ"]],
    ["busca em maiúsculas", "ALIMENTAÇÃO", ["Alimentação"]],
    ["trecho no meio", "mentac", ["Alimentação"]],
    ["% é literal", "100%", ["Desconto de 100%"]],
    ["% sozinho não casa com tudo", "%", ["Desconto de 100%"]],
    ["_ é literal", "nota_fiscal", ["nota_fiscal"]],
    ["_ sozinho não casa com tudo", "_", ["nota_fiscal"]],
    ["\\ é literal", "barra\\inv", ["barra\\invertida"]],
    ["aspas não quebram a consulta", "' or 1=1 --", []],
    ["sem resultado", "farmacia", []],
  ])("%s", async (_, search, expected) => {
    const { items } = await listStatementTransactions(
      userId,
      query(search),
      50,
    );
    expect(items.map((item) => item.description)).toEqual(expected);

    // O resumo do período usa o mesmo filtro.
    const totals = await listStatementDayTotals(userId, query(search));
    expect(totals).toEqual(
      expected.length === 0
        ? []
        : [{ dateKey: "2026-03-10", type: "expense", totalCents: 100 }],
    );
  });

  it("sem busca, traz tudo", async () => {
    const { items } = await listStatementTransactions(userId, query(""), 50);
    expect(items).toHaveLength(DESCRIPTIONS.length);
  });
});
