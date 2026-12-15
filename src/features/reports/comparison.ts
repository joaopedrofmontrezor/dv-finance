import type { DayTypeTotal } from "@/features/transactions/statement";

/**
 * Comparação dos gastos com o mesmo período do mês anterior (SPEC §6). O
 * percentual não é um valor em R$: continua visível com o botão de olho.
 */
export type SpendingComparison =
  { direction: "less" | "more"; percent: number } | { direction: "equal" };

/**
 * Quanto o gasto atual variou sobre o anterior, em % arredondado. Sem gasto
 * no período anterior não há base para comparar: `null`. Variação que
 * arredonda para 0% conta como igual.
 */
export function compareSpending(
  currentCents: number,
  previousCents: number,
): SpendingComparison | null {
  if (previousCents <= 0) return null;

  const diff = currentCents - previousCents;
  const percent = Math.round((Math.abs(diff) * 100) / previousCents);
  if (percent === 0) return { direction: "equal" };
  return { direction: diff < 0 ? "less" : "more", percent };
}

/**
 * Frase da comparação: "12% a menos que até 10 de nov". `dayLabel` é o último
 * dia do período anterior, já formatado.
 */
export function formatSpendingComparison(
  comparison: SpendingComparison,
  dayLabel: string,
): string {
  switch (comparison.direction) {
    case "less":
      return `${comparison.percent}% a menos que até ${dayLabel}`;
    case "more":
      return `${comparison.percent}% a mais que até ${dayLabel}`;
    case "equal":
      return `Mesmo gasto que até ${dayLabel}`;
  }
}

/** Total de saídas, em centavos, dos dias até `endKey` (incluído). */
export function sumExpensesUntil(
  totals: readonly DayTypeTotal[],
  endKey: string,
): number {
  let cents = 0;
  for (const { dateKey, type, totalCents } of totals) {
    if (type === "expense" && dateKey <= endKey) cents += totalCents;
  }
  return cents;
}
