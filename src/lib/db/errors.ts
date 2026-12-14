/** Código do Postgres para violação de restrição única. */
export const PG_UNIQUE_VIOLATION = "23505";

/** Até onde seguir a cadeia de `cause` (evita laço em erro circular). */
const MAX_CAUSE_DEPTH = 5;

/**
 * Se o erro (ou algum `cause` dele) é a violação do índice único `constraint`.
 * O Drizzle embrulha o erro do driver num `DrizzleQueryError`, com o erro do
 * Postgres (que traz `code` e `constraint`) no `cause`.
 */
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_CAUSE_DEPTH; depth++) {
    if (typeof current !== "object" || current === null) return false;
    const { code, constraint: name } = current as {
      code?: unknown;
      constraint?: unknown;
    };
    if (code === PG_UNIQUE_VIOLATION && name === constraint) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
