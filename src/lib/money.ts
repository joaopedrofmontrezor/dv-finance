/**
 * Dinheiro é sempre guardado e somado em centavos inteiros (SPEC §3.1).
 * Aqui ficam a formatação para exibir, a conversão da digitação e a cor do
 * saldo.
 */

/** O que aparece no lugar de qualquer valor com o botão de olho ativo. */
export const HIDDEN_MONEY = "R$ ••••";

/** O mesmo, no formato compacto (`<Money compact>`), onde não cabe o `R$ ••••`. */
export const HIDDEN_MONEY_COMPACT = "••";

/**
 * Máximo de dígitos no campo de valor: R$ 9.999.999,99. Cabe com folga na
 * coluna `amount_cents` (`integer` do Postgres, até R$ 21.474.836,47).
 */
export const MONEY_INPUT_MAX_DIGITS = 9;

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const integerPtBR = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

/** Até 2 algarismos significativos: `1234` → `"1,2 mil"`, `12345` → `"12 mil"`. */
const compactPtBR = new Intl.NumberFormat("pt-BR", { notation: "compact" });

function assertCents(cents: number) {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`Valor em centavos inválido: ${cents}`);
  }
}

/**
 * Valor curto e sem `R$`, para espaços pequenos (células do calendário). Abaixo
 * de R$ 1.000, reais arredondados: `8590` → `"86"`; qualquer valor que não
 * seja zero mostra pelo menos `"1"`, para não parecer vazio. A partir de
 * R$ 1.000, "mil" e "mi": `123456` → `"1,2 mil"`, `150000000` → `"1,5 mi"`.
 * Quem lê a tela ouve o valor completo, por `aria-label`.
 */
export function formatCompactAmount(cents: number): string {
  assertCents(cents);
  if (cents === 0) return "0";

  const abs = Math.abs(cents);
  // Arredonda para reais sem passar por ponto flutuante: 50 centavos sobem.
  const reais = Math.max(1, Math.floor((abs + 50) / 100));
  const text = reais < 1000 ? String(reais) : compactPtBR.format(reais);
  return cents < 0 ? `-${text}` : text;
}

/**
 * `2590` → `"R$ 25,90"`. Negativos (ex.: saldo) saem como `"-R$ 25,90"`.
 * O `Intl` separa o `R$` do número com espaço não separável (U+00A0).
 */
export function formatBRL(cents: number): string {
  assertCents(cents);
  return brl.format(cents / 100);
}

/**
 * Texto do campo de valor, sem o `R$`: `123456` → `"1.234,56"`.
 * Conta só com inteiros, sem passar por ponto flutuante.
 */
export function formatCentsInput(cents: number): string {
  assertCents(cents);
  const abs = Math.abs(cents);
  const reais = integerPtBR.format(Math.trunc(abs / 100));
  const centavos = String(abs % 100).padStart(2, "0");
  return `${cents < 0 ? "-" : ""}${reais},${centavos}`;
}

/**
 * Digitação "da direita": só os dígitos contam e os dois últimos são os
 * centavos. `"2590"` → `2590` (R$ 25,90); `"25,9"` (apagou um dígito) → `259`.
 * Dígitos além de `MONEY_INPUT_MAX_DIGITS` são ignorados.
 */
export function digitsToCents(text: string): number {
  const digits = text
    .replace(/\D/g, "")
    .replace(/^0+/, "")
    .slice(0, MONEY_INPUT_MAX_DIGITS);
  return digits ? Number(digits) : 0;
}

export type ParseAmountError = "invalid" | "negative" | "foreign_currency";

export type ParseAmountResult =
  { ok: true; cents: number } | { ok: false; error: ParseAmountError };

/** Códigos ISO 4217 conhecidos, menos o real. */
const FOREIGN_CURRENCY_CODES = new Set(
  Intl.supportedValuesOf("currency").filter((code) => code !== "BRL"),
);

/** Hífen ou sinal de menos (U+2212), no começo ou no fim. */
const LEADING_MINUS = /^[-−]/;
const TRAILING_MINUS = /[-−]$/;

/** Dígitos separados por `.` ou `,`, sem separador nas pontas ou repetido. */
const AMOUNT_PATTERN = /^\d+(?:[.,]\d+)*$/;

/** Último separador seguido de exatamente 1 ou 2 dígitos no fim: é o decimal. */
const DECIMAL_PART = /[.,](\d{1,2})$/;

const invalid = { ok: false, error: "invalid" } as const;

function positiveCents(cents: number): ParseAmountResult {
  return Number.isSafeInteger(cents) && cents > 0
    ? { ok: true, cents }
    : invalid;
}

function parseNumberAmount(value: number): ParseAmountResult {
  if (!Number.isFinite(value)) return invalid;
  if (value < 0) return { ok: false, error: "negative" };

  const scaled = value * 100;
  const cents = Math.round(scaled);
  // Mais de duas casas decimais (ex.: 25.999) não é um valor em reais.
  if (Math.abs(scaled - cents) > 1e-6) return invalid;
  return positiveCents(cents);
}

/** `"1.234,56"` → `123456`; `null` se não for um número no formato aceito. */
function decimalTextToCents(text: string): number | null {
  if (!AMOUNT_PATTERN.test(text)) return null;

  const decimal = DECIMAL_PART.exec(text);
  const integerPart = decimal ? text.slice(0, decimal.index) : text;
  const fraction = decimal ? decimal[1].padEnd(2, "0") : "00";
  const cents = Number(integerPart.replace(/[.,]/g, "") + fraction);
  return Number.isSafeInteger(cents) ? cents : null;
}

function parseTextAmount(text: string): ParseAmountResult {
  // `\s` cobre o espaço não separável (U+00A0) e o estreito (U+202F).
  const compact = text.replace(/\s+/g, "");
  const withoutReal = compact.replace(/R\$|BRL/i, "");

  // Moeda estrangeira vem antes do sinal: "-US$ 12.00" também é estrangeira.
  if (/\p{Sc}/u.test(withoutReal)) {
    return { ok: false, error: "foreign_currency" };
  }
  const words = withoutReal.match(/\p{L}+/gu) ?? [];
  if (words.some((word) => FOREIGN_CURRENCY_CODES.has(word.toUpperCase()))) {
    return { ok: false, error: "foreign_currency" };
  }
  if (words.length > 0) return invalid;

  let body = withoutReal;
  let negative = false;
  if (LEADING_MINUS.test(body)) {
    body = body.slice(1);
    negative = true;
  } else if (TRAILING_MINUS.test(body)) {
    body = body.slice(0, -1);
    negative = true;
  }

  const cents = decimalTextToCents(body);
  if (cents === null || cents === 0) return invalid;
  if (negative) return { ok: false, error: "negative" };
  return positiveCents(cents);
}

/**
 * Converte o valor que chega do Apple Pay (texto ou número) em centavos
 * (SPEC §5.4). Ignora `R$` (ou `BRL`) e espaços. O separador decimal é o
 * último `,` ou `.` seguido de 1 ou 2 dígitos no fim; os demais são de milhar.
 *
 * Não lança erro: devolve `invalid` (ilegível ou zero), `negative` (estorno)
 * ou `foreign_currency`, para o endpoint montar a `message` certa (§5.2).
 * O teto de R$ 100.000,00 do Apple Pay é aplicado no endpoint, não aqui.
 */
export function parseAmountToCents(input: string | number): ParseAmountResult {
  return typeof input === "number"
    ? parseNumberAmount(input)
    : parseTextAmount(input);
}

/** Cor do saldo: verde se positivo, vermelho se negativo, neutro se zero. */
export function balanceType(cents: number) {
  if (cents > 0) return "income" as const;
  if (cents < 0) return "expense" as const;
  return undefined;
}
