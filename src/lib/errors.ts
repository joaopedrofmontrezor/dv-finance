import { DrizzleQueryError } from "drizzle-orm";

/** O que vai para o log de um erro: o suficiente para investigar, sem dados. */
export type ErrorDescription = {
  name: string;
  /** Código do Postgres (SQLSTATE), ex.: `23505`. */
  code?: string;
  message?: string;
  constraint?: string;
  table?: string;
};

/**
 * Descreve um erro para o log sem a consulta nem os parâmetros do banco
 * (SPEC §9). A mensagem e a stack do erro do Drizzle trazem o SQL e os valores
 * (descrições, ids, hash de token): delas só entra a causa, o erro do
 * Postgres. Do erro do Postgres ficam fora `detail`, `hint` e `where`, que
 * também podem ter valores.
 *
 * Use sempre: `console.error("[feature] falha ao …", describeError(error))`.
 */
export function describeError(error: unknown): ErrorDescription {
  if (!(error instanceof Error)) return { name: typeof error };

  const source = isQueryError(error) ? error.cause : error;
  if (!(source instanceof Error)) return { name: error.name };

  const fields = source as Error & Record<string, unknown>;
  return omitUndefined({
    name: source.name,
    code: stringField(fields.code),
    message: stringField(source.message),
    constraint: stringField(fields.constraint),
    table: stringField(fields.table),
  });
}

/** `describeError` numa linha, para mensagens de terminal (scripts). */
export function formatError(error: unknown): string {
  const { name, code, message, constraint, table } = describeError(error);
  const extra = [
    code && `código ${code}`,
    table && `tabela ${table}`,
    constraint && `restrição ${constraint}`,
  ].filter(Boolean);
  const base = message ?? name;
  return extra.length > 0 ? `${base} (${extra.join(", ")})` : base;
}

function isQueryError(error: Error): boolean {
  // Também pelo formato, caso o erro venha de outra cópia do drizzle-orm.
  return (
    error instanceof DrizzleQueryError ||
    ("query" in error && "params" in error)
  );
}

function stringField(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

function omitUndefined(description: ErrorDescription): ErrorDescription {
  return Object.fromEntries(
    Object.entries(description).filter(([, value]) => value !== undefined),
  ) as ErrorDescription;
}
