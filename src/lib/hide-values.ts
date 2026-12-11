/**
 * Preferência do botão de olho (SPEC §6). Fica num cookie, e não no
 * `localStorage`, para o servidor já renderizar `R$ ••••` sem "piscar".
 * Não é dado sensível: o cookie é gravado pelo próprio cliente.
 */

export const HIDE_VALUES_COOKIE = "dv-hide-values";

/** Um ano, em segundos. */
const MAX_AGE = 60 * 60 * 24 * 365;

/** Só `"1"` oculta; ausente ou qualquer outro valor mostra os valores. */
export function parseHideValues(value: string | undefined): boolean {
  return value === "1";
}

/** Lê a preferência de uma string no formato de `document.cookie`. */
export function readHideValuesFromCookies(cookieString: string): boolean {
  for (const part of cookieString.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === HIDE_VALUES_COOKIE) return parseHideValues(rest.join("="));
  }
  return false;
}

/** Valor para atribuir a `document.cookie`. */
export function serializeHideValuesCookie(hidden: boolean): string {
  return `${HIDE_VALUES_COOKIE}=${hidden ? "1" : "0"}; Path=/; Max-Age=${MAX_AGE}; SameSite=Lax`;
}
