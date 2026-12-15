import {
  parseStatementParams,
  statementHref,
  UNCATEGORIZED,
  withFilters,
} from "@/features/transactions/statement-params";

/**
 * Extrato de um mês filtrado por uma categoria, para o "Top categorias" da
 * Início e o relatório mensal. `dateKey` é qualquer dia do mês. Sem categoria
 * (`null`), filtra as saídas "A categorizar" (`categoria=sem&tipo=saida`): os
 * relatórios somam só saídas, e uma entrada sem categoria faria o total do
 * extrato não bater.
 */
export function categoryStatementHref(
  categoryId: string | null,
  dateKey: string,
): string {
  const month = parseStatementParams({ periodo: "mes", data: dateKey });
  return statementHref(
    withFilters(
      month,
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
