import { type SQL, type SQLWrapper, sql } from "drizzle-orm";

/** Caractere de escape do `LIKE` (o padrão do Postgres, escrito por extenso na consulta). */
const LIKE_ESCAPE = "\\";

/**
 * Escapa os curingas do `LIKE`: quem busca "100%" ou "a_b" procura o texto
 * literal, não um padrão.
 */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `${LIKE_ESCAPE}${char}`);
}

/** Padrão "contém o trecho", com os curingas do texto escapados. */
export function containsPattern(value: string): string {
  return `%${escapeLike(value)}%`;
}

/**
 * Busca por trecho ignorando maiúsculas e acentos: "alimentacao" encontra
 * "Alimentação". Aplica `unaccent(lower(...))` dos dois lados (extensão
 * `unaccent`, migração 0004).
 */
export function searchCondition(column: SQLWrapper, term: string): SQL {
  return sql`unaccent(lower(${column})) like unaccent(lower(${containsPattern(term)})) escape ${sql.raw(`'${LIKE_ESCAPE}'`)}`;
}
