import { DrizzleQueryError } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authLog, sanitizeAuthLog } from "./auth-logger";

const QUERY = 'delete from "session" where "session"."token" = $1';
const TOKEN = "token-da-sessao-secreto";

function queryError() {
  const cause = Object.assign(new Error("canceling statement"), {
    code: "57014",
  });
  return new DrizzleQueryError(QUERY, [TOKEN], cause);
}

describe("sanitizeAuthLog", () => {
  it("passa os erros por describeError (sem a consulta nem os parâmetros)", () => {
    const entries = sanitizeAuthLog("Failed to delete session from database", [
      queryError(),
    ]);

    expect(entries).toEqual([
      "[better-auth] Failed to delete session from database",
      { name: "Error", code: "57014", message: "canceling statement" },
    ]);
    expect(JSON.stringify(entries)).not.toContain(TOKEN);
    expect(JSON.stringify(entries)).not.toContain("delete from");
  });

  it("trata o erro que vem no lugar da mensagem", () => {
    const entries = sanitizeAuthLog(queryError(), []);

    expect(entries[0]).toBe("[better-auth]");
    expect(entries[1]).toMatchObject({ code: "57014" });
    expect(JSON.stringify(entries)).not.toContain(TOKEN);
  });

  it("corta a consulta de uma mensagem em texto", () => {
    const entries = sanitizeAuthLog(queryError().message, []);

    expect(entries).toEqual([
      "[better-auth] Failed query (consulta e parâmetros omitidos)",
    ]);
  });

  it("corta a consulta também nos argumentos em texto", () => {
    const entries = sanitizeAuthLog("INTERNAL_SERVER_ERROR", [
      `causa: ${queryError().message}`,
    ]);

    expect(entries[1]).toBe(
      "causa: Failed query (consulta e parâmetros omitidos)",
    );
  });

  it("não loga a causa de um erro do Better Auth", () => {
    const error = new Error("Failed to get session", { cause: queryError() });

    expect(sanitizeAuthLog("INTERNAL_SERVER_ERROR", [error])).toEqual([
      "[better-auth] INTERNAL_SERVER_ERROR",
      { name: "Error", message: "Failed to get session" },
    ]);
  });

  it("identifica a falha de conexão por trás de um erro do Better Auth", () => {
    const refused = Object.assign(new Error("connect ECONNREFUSED host"), {
      code: "ECONNREFUSED",
    });
    const error = new Error("Failed to get session", {
      cause: new DrizzleQueryError(QUERY, [TOKEN], refused),
    });

    expect(sanitizeAuthLog("INTERNAL_SERVER_ERROR", [error])).toEqual([
      "[better-auth] INTERNAL_SERVER_ERROR",
      { name: "ConnectionError", code: "ECONNREFUSED" },
    ]);
  });

  it("omite objetos, que podem ter valores do banco", () => {
    const entries = sanitizeAuthLog("Failed to query fallback join:", [
      { where: [{ field: "token", value: TOKEN }], limit: 1 },
    ]);

    expect(entries[1]).toBe("[object omitido]");
  });

  it("mantém números, booleanos e vazios", () => {
    expect(sanitizeAuthLog("x", [1, false, null, undefined])).toEqual([
      "[better-auth] x",
      1,
      false,
      null,
      undefined,
    ]);
  });
});

describe("authLog", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("escreve no console conforme o nível", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    authLog("error", "e", queryError());
    authLog("warn", "w");
    authLog("info", "i");

    expect(error).toHaveBeenCalledWith("[better-auth] e", {
      name: "Error",
      code: "57014",
      message: "canceling statement",
    });
    expect(warn).toHaveBeenCalledWith("[better-auth] w");
    expect(log).toHaveBeenCalledWith("[better-auth] i");
  });
});
