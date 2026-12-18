import type { BetterAuthOptions } from "better-auth";

import { describeError } from "@/lib/errors";

type AuthLog = NonNullable<NonNullable<BetterAuthOptions["logger"]>["log"]>;
type LogLevel = Parameters<AuthLog>[0];

const PREFIX = "[better-auth]";
/** Começo da mensagem do `DrizzleQueryError`; dali em diante vêm o SQL e os parâmetros. */
const QUERY_MARKER = "Failed query:";
const QUERY_OMITTED = "Failed query (consulta e parâmetros omitidos)";

/**
 * Logger do Better Auth (opção `logger.log`) sem a consulta nem os parâmetros
 * do banco (SPEC §9, #73). O logger padrão dele passa o erro cru para o
 * `console.error` (ex.: ao encerrar a sessão, com o token como parâmetro) e às
 * vezes loga `error.message` como texto, ou objetos com os valores do `where`.
 *
 * - erros: `describeError`;
 * - texto: corta a partir de `Failed query:`;
 * - números, booleanos e vazios: como vieram;
 * - outros objetos: omitidos (podem ter valores do banco).
 */
export const authLog: AuthLog = (level, message, ...args) => {
  const entries = sanitizeAuthLog(message, args);
  writeLog(level, entries);
};

/** O que `authLog` escreve: o prefixo com a mensagem, e os argumentos tratados. */
export function sanitizeAuthLog(message: unknown, args: unknown[]): unknown[] {
  // Às vezes a "mensagem" é o próprio erro (`logger.error(error)`).
  const [text, rest] =
    typeof message === "string" ? [message, args] : ["", [message, ...args]];
  const head = `${PREFIX} ${withoutQuery(text)}`.trimEnd();
  return [head, ...rest.map(sanitizeArg)];
}

function sanitizeArg(arg: unknown): unknown {
  if (arg instanceof Error) return describeError(arg);
  if (typeof arg === "string") return withoutQuery(arg);
  if (
    arg === null ||
    arg === undefined ||
    typeof arg === "number" ||
    typeof arg === "boolean"
  ) {
    return arg;
  }
  return `[${typeof arg} omitido]`;
}

function withoutQuery(text: string): string {
  const index = text.indexOf(QUERY_MARKER);
  return index === -1 ? text : `${text.slice(0, index)}${QUERY_OMITTED}`;
}

function writeLog(level: LogLevel, entries: unknown[]) {
  if (level === "error") console.error(...entries);
  else if (level === "warn") console.warn(...entries);
  else console.log(...entries);
}
