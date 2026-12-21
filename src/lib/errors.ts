import { DrizzleQueryError } from "drizzle-orm";

/** O que vai para o log de um erro: o suficiente para investigar, sem dados. */
export type ErrorDescription = {
  name: string;
  /**
   * Código do Postgres (SQLSTATE), ex.: `23505`, ou o motivo de uma
   * `ConnectionError`, ex.: `ECONNREFUSED`.
   */
  code?: string;
  message?: string;
  constraint?: string;
  table?: string;
};

/** `name` das falhas de conexão, seja qual for o erro original. */
const CONNECTION_ERROR = "ConnectionError";

/** Códigos de rede do Node e do `fetch`/WebSocket dele (undici). */
const NETWORK_CODES = new Set([
  "EAI_AGAIN",
  "ECONNABORTED",
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "ENOTFOUND",
  "EPIPE",
  "ETIMEDOUT",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_SOCKET",
]);

/**
 * SQLSTATE de conexão: classe 08, conexões esgotadas (53300) e servidor
 * desligando ou iniciando (57P01 a 57P03).
 */
const CONNECTION_SQLSTATE = /^(08[0-9A-Z]{3}|53300|57P0[123])$/;

/** O driver do Neon não põe código nestes erros: só dá para ver pela mensagem. */
const DRIVER_MESSAGES: [pattern: RegExp, code: string][] = [
  [
    /^(Connection terminated due to connection timeout|timeout exceeded when trying to connect)/,
    "CONNECTION_TIMEOUT",
  ],
  [
    /^(Connection terminated|Client was closed|Client has encountered a connection error)/,
    "CONNECTION_CLOSED",
  ],
  [/^All attempts to open a WebSocket/, "WEBSOCKET_ERROR"],
];

/** Quantos níveis de `cause`/`error` olhar (evita ciclos). */
const MAX_DEPTH = 5;

/**
 * Descreve um erro para o log sem a consulta nem os parâmetros do banco
 * (SPEC §9). A mensagem e a stack do erro do Drizzle trazem o SQL e os valores
 * (descrições, ids, hash de token): delas só entra a causa, o erro do
 * Postgres. Do erro do Postgres ficam fora `detail`, `hint` e `where`, que
 * também podem ter valores.
 *
 * Falha de conexão vira `{ name: "ConnectionError", code }`, sem a mensagem,
 * que pode trazer o host do banco.
 *
 * Use sempre: `console.error("[feature] falha ao …", describeError(error))`.
 */
export function describeError(error: unknown): ErrorDescription {
  const connectionCode = findConnectionCode(error);
  if (connectionCode) return { name: CONNECTION_ERROR, code: connectionCode };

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

/**
 * Motivo da falha de conexão, ou `undefined` se o erro for outro. Prefere o
 * código mais específico da cadeia. O WebSocket do Node não diz o motivo
 * (porta recusada, DNS, queda): sem código na cadeia, fica `WEBSOCKET_ERROR`.
 */
function findConnectionCode(error: unknown): string | undefined {
  const chain = errorChain(error);
  return (
    firstDefined(chain, ({ code }) =>
      typeof code === "string" &&
      (NETWORK_CODES.has(code) || CONNECTION_SQLSTATE.test(code))
        ? code
        : undefined,
    ) ??
    firstDefined(chain, ({ message }) =>
      typeof message === "string"
        ? DRIVER_MESSAGES.find(([pattern]) => pattern.test(message))?.[1]
        : undefined,
    ) ??
    // O driver rejeita com o próprio evento do WebSocket, que não é um `Error`.
    firstDefined(chain, (item) =>
      item instanceof Event && item.type === "error"
        ? "WEBSOCKET_ERROR"
        : undefined,
    )
  );
}

/** O erro e os que ele embrulha: `cause`, `error` (eventos) e `errors`. */
function errorChain(error: unknown, depth = 0): Record<string, unknown>[] {
  if (typeof error !== "object" || error === null || depth > MAX_DEPTH) {
    return [];
  }
  // Um objeto qualquer não é um erro: não procura nada nele.
  if (!(error instanceof Error) && !(error instanceof Event)) return [];

  const fields = error as unknown as Record<string, unknown>;
  const nested = [
    fields.cause,
    fields.error,
    ...(Array.isArray(fields.errors) ? fields.errors : []),
  ];
  return [fields, ...nested.flatMap((item) => errorChain(item, depth + 1))];
}

function firstDefined<T, R>(
  items: T[],
  pick: (item: T) => R | undefined,
): R | undefined {
  for (const item of items) {
    const value = pick(item);
    if (value !== undefined) return value;
  }
  return undefined;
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
