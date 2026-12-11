/**
 * Dinheiro é sempre guardado e somado em centavos inteiros (SPEC §3.1).
 * Aqui ficam só a formatação para exibir e a conversão da digitação.
 */

/** O que aparece no lugar de qualquer valor com o botão de olho ativo. */
export const HIDDEN_MONEY = "R$ ••••";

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

function assertCents(cents: number) {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`Valor em centavos inválido: ${cents}`);
  }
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
