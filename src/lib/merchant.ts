/**
 * Normalização do nome do estabelecimento que chega do Apple Pay (SPEC §5.3).
 * O resultado vai para `merchant_normalized` e é a base da categorização
 * automática (§5.5) e da checagem de duplicidade (§5.2).
 */

export type NormalizedMerchant = {
  /** Nome normalizado; vazio se não sobrou nada (o endpoint rejeita). */
  name: string;
  /** `key` de uma categoria padrão sugerida pelo prefixo (ex.: `ifd*` → `food`). */
  categoryHint: string | null;
};

/** Prefixos que indicam a categoria antes de serem removidos (§5.3, passo 3). */
const CATEGORY_HINT_PREFIXES: Readonly<Record<string, string>> = {
  ifd: "food",
  ifood: "food",
};

/** Prefixos de adquirentes e intermediadores, sempre seguidos de `*`. */
const ACQUIRER_PREFIXES = [
  "pag",
  "pg",
  "mp",
  "mercpago",
  "sumup",
  "picpay",
  "paypal",
  "pp",
  "ebn",
  ...Object.keys(CATEGORY_HINT_PREFIXES),
];

const PREFIX_PATTERN = new RegExp(
  `^(${ACQUIRER_PREFIXES.join("|")})\\s*\\*\\s*`,
);

/** Sufixos societários, só no fim e depois de outra palavra (§5.3, passo 6). */
const COMPANY_SUFFIX = / (?:ltda|me|epp|eireli|sa|s a)$/;

/**
 * `"PADARIA SÃO JOSÉ LTDA"` → `padaria sao jose`;
 * `"IFD*Restaurante Bom Prato"` → `restaurante bom prato` com dica `food`.
 */
export function normalizeMerchant(raw: string): NormalizedMerchant {
  // NFKD separa os acentos e troca espaços especiais (ex.: U+00A0) por espaço.
  let name = raw.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();

  let categoryHint: string | null = null;
  for (
    let prefix = PREFIX_PATTERN.exec(name);
    prefix;
    prefix = PREFIX_PATTERN.exec(name)
  ) {
    categoryHint ??= CATEGORY_HINT_PREFIXES[prefix[1]] ?? null;
    name = name.slice(prefix[0].length);
  }

  name = name.replace(/[^a-z0-9]+/g, " ").trim();
  while (COMPANY_SUFFIX.test(name)) {
    name = name.replace(COMPANY_SUFFIX, "");
  }

  return { name, categoryHint };
}
