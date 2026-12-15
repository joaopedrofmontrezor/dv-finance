import {
  parseStatementParams,
  statementHref,
  UNCATEGORIZED,
  withFilters,
} from "@/features/transactions/statement-params";

/**
 * Extrato do mês atual filtrado por uma categoria, para o "Top categorias".
 * Sem categoria (`null`), filtra as saídas "A categorizar"
 * (`categoria=sem&tipo=saida`): a barra soma só saídas, e uma entrada sem
 * categoria faria o total do extrato não bater.
 */
export function categoryStatementHref(
  categoryId: string | null,
  now: Date = new Date(),
): string {
  const currentMonth = parseStatementParams({}, now);
  return statementHref(
    withFilters(
      currentMonth,
      categoryId
        ? { category: categoryId }
        : { category: UNCATEGORIZED, type: "expense" },
    ),
  );
}

/** Extrato de um dia só, sem filtros: o "Ver no extrato" do calendário. */
export function dayStatementHref(dateKey: string): string {
  return statementHref(parseStatementParams({ periodo: "dia", data: dateKey }));
}
