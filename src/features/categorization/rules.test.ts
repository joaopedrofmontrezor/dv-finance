import { describe, expect, it } from "vitest";

import { DEFAULT_CATEGORIES } from "@/features/categories/defaults";
import { normalizeMerchant } from "@/lib/merchant";

import {
  KEYWORD_RULES,
  type KeywordRule,
  matchesKeyword,
  matchKeywordRule,
  suggestionKeys,
} from "./rules";

/** Nome cru do Apple Pay → `key` sugerido pelas regras. */
function ruleFor(raw: string): string | null {
  return matchKeywordRule(normalizeMerchant(raw).name);
}

describe("KEYWORD_RULES", () => {
  it("toda palavra-chave já está na forma normalizada", () => {
    for (const { keywords } of KEYWORD_RULES) {
      for (const keyword of keywords) {
        expect(normalizeMerchant(keyword).name).toBe(keyword);
      }
    }
  });

  it("todo key aponta para uma categoria padrão de saída", () => {
    const expenseKeys = new Set<string>(
      DEFAULT_CATEGORIES.filter((c) => c.type === "expense").map((c) => c.key),
    );
    for (const { key } of KEYWORD_RULES) {
      expect(expenseKeys.has(key)).toBe(true);
    }
  });

  it("não repete palavra-chave", () => {
    const all = KEYWORD_RULES.flatMap((rule) => rule.keywords);
    expect(new Set(all).size).toBe(all.length);
  });

  it("não tem o 99 sozinho", () => {
    const all = KEYWORD_RULES.flatMap((rule) => rule.keywords);
    expect(all).not.toContain("99");
  });
});

describe("matchesKeyword", () => {
  it.each<[string, string, boolean]>([
    ["metro sp", "metro", true],
    ["estacao metro", "metro", true],
    ["metro", "metro", true],
    ["metropole", "metro", false],
    ["barbearia", "bar", false],
    ["pagode bar", "bar", true],
    ["bar do ze", "bar", true],
    ["supermercado dia", "mercado", false],
    ["mercado livre", "mercado livre", true],
    ["mercadolivre", "mercado livre", false],
    ["pao de acucar", "pao de acucar", true],
  ])("%j com %j → %j", (name, keyword, expected) => {
    expect(matchesKeyword(name, keyword)).toBe(expected);
  });
});

describe("matchKeywordRule", () => {
  it("casa por palavra inteira com uma regra de exemplo", () => {
    const rules: KeywordRule[] = [{ key: "leisure", keywords: ["bar"] }];
    expect(matchKeywordRule("pagode bar", rules)).toBe("leisure");
    expect(matchKeywordRule("barbearia", rules)).toBeNull();
    expect(matchKeywordRule("bares", rules)).toBeNull();
  });

  it("vale a primeira regra da lista", () => {
    const rules: KeywordRule[] = [
      { key: "shopping", keywords: ["mercado livre"] },
      { key: "groceries", keywords: ["mercado"] },
    ];
    expect(matchKeywordRule("mercado livre", rules)).toBe("shopping");
    expect(matchKeywordRule("mercado bom preco", rules)).toBe("groceries");
  });

  it("nome vazio não casa", () => {
    expect(matchKeywordRule("")).toBeNull();
  });

  it.each<[string, string | null]>([
    // específicas antes das genéricas
    ["MERCADO LIVRE", "shopping"],
    ["MERCPAGO*MERCADO LIVRE", "shopping"],
    ["Mercado Bom Preço Ltda.", "groceries"],
    ["SUPERMERCADO DIA", "groceries"],
    ["AMAZON PRIME VIDEO", "subscriptions"],
    ["AMAZON MARKETPLACE", "shopping"],
    ["Pão de Açúcar", "groceries"],
    ["Emporio Santo Ivo", "groceries"],
    ["EMPÓRIO SANTO IVO LTDA", "groceries"],
    ["C&A", "shopping"],
    ["APPLE.COM/BILL", "subscriptions"],
    // bar ≠ barbearia
    ["BARBEARIA DO ZE", "personal_care"],
    ["PICPAY*BARBEARIA", "personal_care"],
    // cafe
    ["SUMUP*CAFE DA ESQUINA", "food"],
    ["Café Central", "food"],
    ["CAFETERIA BRASIL", "food"],
    ["NESCAFE LOJA", null],
    ["CAFEZAL MODAS", null],
    // pet
    ["PET SHOP AMIGO", "pets"],
    ["PETZ", "pets"],
    ["PETROBRAS DISTRIBUIDORA", null],
    ["PETECA SPORTS", null],
    ["CARPET HOUSE", null],
    // metro
    ["METRO SP", "transport"],
    ["ESTACAO METRO LUZ", "transport"],
    ["HOTEL METROPOLE", null],
    ["METROPOLITAN STORE", null],
    // shell
    ["PG *POSTO SHELL", "transport"],
    ["SHELL SELECT", "transport"],
    ["SHELLBY BURGUERIA", null],
    ["SEASHELL MODAS", null],
    // 99
    ["99APP", "transport"],
    ["99 POP", "transport"],
    ["99 TAXI", "transport"],
    ["LOJA 99", null],
    ["Posto 99", "transport"],
    ["TUDO POR 1 99", null],
    // mcdonalds e variações
    ["Mc Donald's", "food"],
    ["MCDONALDS", "food"],
    ["MC DONALDS", "food"],
    ["McDonald's", "food"],
    // demais regras
    ["IFOOD", "food"],
    ["UBER TRIP", "transport"],
    ["Drogaria São Paulo S.A.", "health"],
    ["DROGA RAIA", "health"],
    ["CINEMARK", "leisure"],
    ["SALAO BELEZA PURA", "personal_care"],
    ["COBASI", "pets"],
    ["NETFLIX.COM", "subscriptions"],
    // desconhecidos e nomes colados
    ["PAG*PadariaSaoJose", null],
    ["LOJA DO ZE", null],
    ["", null],
  ])("%j → %j", (raw, key) => {
    expect(ruleFor(raw)).toBe(key);
  });
});

describe("suggestionKeys", () => {
  it("dica do prefixo vem antes da regra", () => {
    expect(
      suggestionKeys({ name: "mercado central", categoryHint: "food" }),
    ).toEqual(["food", "groceries"]);
  });

  it("não repete o key quando dica e regra coincidem", () => {
    expect(
      suggestionKeys(normalizeMerchant("IFD*Restaurante Bom Prato")),
    ).toEqual(["food"]);
  });

  it("sem dica, só a regra", () => {
    expect(suggestionKeys(normalizeMerchant("PG *POSTO SHELL"))).toEqual([
      "transport",
    ]);
  });

  it("só a dica, quando nenhuma regra casa", () => {
    expect(suggestionKeys(normalizeMerchant("IFD*Hamburgueria"))).toEqual([
      "food",
    ]);
  });

  it("vazio quando não há dica nem regra", () => {
    expect(suggestionKeys(normalizeMerchant("PAG*PadariaSaoJose"))).toEqual([]);
  });

  it("só a primeira regra entra (regra arquivada não cai na seguinte)", () => {
    expect(suggestionKeys(normalizeMerchant("MERCADO LIVRE"))).toEqual([
      "shopping",
    ]);
  });
});
