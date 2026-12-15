/** Largura mínima de uma barra, em %, para um valor pequeno continuar visível. */
export const MIN_BAR_WIDTH = 2;

/**
 * Largura de uma barra horizontal, em % da maior: a maior ocupa 100%. Valor
 * zero (ou sem maior) não tem barra.
 */
export function barWidthPercent(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  const percent = Math.round((Math.min(value, max) * 100) / max);
  return Math.max(MIN_BAR_WIDTH, percent);
}
