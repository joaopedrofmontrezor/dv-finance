import type { NormalizedMerchant } from "@/lib/merchant";

/** Palavras-chave que levam ao `key` de uma categoria padrão de saída. */
export type KeywordRule = {
  key: string;
  /** Já na forma do `normalizeMerchant` (ex.: `c a`, `pao de acucar`). */
  keywords: readonly string[];
};

/**
 * Regras por palavra-chave (SPEC §5.5, passo 3). A ordem importa: vale a
 * primeira palavra que casar, percorrendo as regras de cima para baixo. Por
 * isso as mais específicas vêm antes (ex.: "mercado livre" antes de "mercado",
 * "prime video" antes de "amazon").
 *
 * `99` sozinho não entra: casaria com qualquer nome que tenha "99". A lista é
 * um ponto de partida e será ajustada com dados reais.
 */
export const KEYWORD_RULES: readonly KeywordRule[] = [
  {
    key: "subscriptions",
    keywords: [
      "netflix",
      "spotify",
      "apple com",
      "disney",
      "prime video",
      "youtube",
    ],
  },
  {
    key: "shopping",
    keywords: [
      "mercado livre",
      "amazon",
      "shopee",
      "magalu",
      "magazine luiza",
      "renner",
      "riachuelo",
      "c a",
      "zara",
    ],
  },
  {
    key: "groceries",
    keywords: [
      "supermercado",
      "mercado",
      "atacadao",
      "assai",
      "carrefour",
      "pao de acucar",
      "hortifruti",
      "sacolao",
      "emporio",
    ],
  },
  {
    key: "food",
    keywords: [
      "ifood",
      "restaurante",
      "lanchonete",
      "padaria",
      "pizzaria",
      "burger",
      "mcdonalds",
      "mc donald s",
      "mc donalds",
      "mcdonald s",
      "starbucks",
      "cafeteria",
      "cafe",
      "sorveteria",
      "acai",
    ],
  },
  {
    key: "transport",
    keywords: [
      "uber",
      "99app",
      "99 pop",
      "99 taxi",
      "posto",
      "shell",
      "ipiranga",
      "estacionamento",
      "estapar",
      "sem parar",
      "metro",
    ],
  },
  {
    key: "health",
    keywords: [
      "drogaria",
      "farmacia",
      "droga raia",
      "drogasil",
      "pague menos",
      "laboratorio",
      "clinica",
    ],
  },
  {
    key: "leisure",
    keywords: ["cinema", "cinemark", "ingresso", "teatro"],
  },
  {
    key: "personal_care",
    keywords: ["barbearia", "salao", "cabeleireiro", "estetica"],
  },
  {
    key: "pets",
    keywords: ["pet", "petz", "cobasi", "veterinario"],
  },
];

/**
 * Casamento por palavra inteira: `metro` casa com `metro sp`, mas não com
 * `metropole`. Funciona porque o nome normalizado só tem `[a-z0-9]` separados
 * por um espaço.
 */
export function matchesKeyword(name: string, keyword: string): boolean {
  return ` ${name} `.includes(` ${keyword} `);
}

/** `key` da primeira regra cuja palavra casa com o nome; `null` se nenhuma. */
export function matchKeywordRule(
  name: string,
  rules: readonly KeywordRule[] = KEYWORD_RULES,
): string | null {
  if (!name) return null;
  for (const rule of rules) {
    if (rule.keywords.some((keyword) => matchesKeyword(name, keyword))) {
      return rule.key;
    }
  }
  return null;
}

/**
 * `key` candidatos, na ordem de preferência: a dica do prefixo (§5.5, passo 2)
 * e depois a primeira regra que casar (passo 3). O `suggestCategory` fica com
 * o primeiro cuja categoria está ativa. Como só a primeira regra entra, uma
 * regra que aponta para categoria arquivada não cai na regra seguinte
 * ("mercado livre" com Compras arquivada não vira Mercado); já a dica
 * arquivada passa para a regra.
 */
export function suggestionKeys(merchant: NormalizedMerchant): string[] {
  const keys: string[] = [];
  if (merchant.categoryHint) keys.push(merchant.categoryHint);
  const ruleKey = matchKeywordRule(merchant.name);
  if (ruleKey && !keys.includes(ruleKey)) keys.push(ruleKey);
  return keys;
}
