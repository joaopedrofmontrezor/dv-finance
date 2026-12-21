import { Pool } from "@neondatabase/serverless";
import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { describeError, formatError } from "./errors";

const QUERY =
  'insert into "transactions" ("description", "amount") values ($1, $2)';
const PARAMS = ["Padaria do Zé", 1234];

/** Erro do Postgres como o driver entrega (formato do `pg`). */
function postgresError() {
  return Object.assign(
    new Error('duplicate key value violates unique constraint "x_key"'),
    {
      name: "error",
      code: "23505",
      detail: "Key (description)=(Padaria do Zé) already exists.",
      hint: "valor secreto no hint",
      where: "valor secreto no where",
      constraint: "x_key",
      table: "transactions",
    },
  );
}

describe("describeError", () => {
  it("de um erro de consulta, loga só a causa, sem a consulta nem os parâmetros", () => {
    const error = new DrizzleQueryError(QUERY, PARAMS, postgresError());

    const description = describeError(error);

    expect(description).toEqual({
      name: "error",
      code: "23505",
      message: 'duplicate key value violates unique constraint "x_key"',
      constraint: "x_key",
      table: "transactions",
    });
    const logged = JSON.stringify(description);
    expect(logged).not.toContain("insert into");
    expect(logged).not.toContain("Padaria");
    expect(logged).not.toContain("1234");
    expect(logged).not.toContain("secreto");
  });

  it("de um erro de consulta sem causa, não loga a mensagem (que tem a consulta)", () => {
    const error = new DrizzleQueryError(QUERY, PARAMS);

    expect(describeError(error)).toEqual({ name: "Error" });
  });

  it("reconhece o erro de consulta pelo formato (query e params)", () => {
    const error = Object.assign(new Error(`Failed query: ${QUERY}`), {
      query: QUERY,
      params: PARAMS,
      cause: postgresError(),
    });

    expect(describeError(error)).toMatchObject({
      name: "error",
      code: "23505",
    });
    expect(JSON.stringify(describeError(error))).not.toContain("Padaria");
  });

  it("de um erro do Postgres sem o Drizzle, mantém código, tabela e restrição", () => {
    expect(describeError(postgresError())).toMatchObject({
      code: "23505",
      constraint: "x_key",
      table: "transactions",
    });
    expect(JSON.stringify(describeError(postgresError()))).not.toContain(
      "Padaria",
    );
  });

  it("de um erro comum, loga nome e mensagem", () => {
    expect(describeError(new TypeError("falhou"))).toEqual({
      name: "TypeError",
      message: "falhou",
    });
  });

  it("não loga a stack", () => {
    const description = describeError(new Error("falhou"));

    expect(description).not.toHaveProperty("stack");
  });

  it("ignora code, tabela e restrição que não são texto", () => {
    const error = Object.assign(new Error("falhou"), {
      code: 42,
      table: null,
      constraint: "",
    });

    expect(describeError(error)).toEqual({ name: "Error", message: "falhou" });
  });

  it("de algo que não é Error, loga só o tipo", () => {
    expect(describeError("senha123")).toEqual({ name: "string" });
    expect(describeError({ token: "abc" })).toEqual({ name: "object" });
    expect(describeError(undefined)).toEqual({ name: "undefined" });
  });
});

describe("describeError em falhas de conexão", () => {
  const HOST = "ep-secreto.neon.test";

  function withCode(code: string, message = `connect ${code} ${HOST}:443`) {
    return Object.assign(new Error(message), { code, hostname: HOST });
  }

  /** Evento do WebSocket nativo: não é um `Error` e não diz o motivo. */
  function webSocketEvent(error: Error = new TypeError("")) {
    return Object.assign(new Event("error"), { message: "", error });
  }

  it.each([
    "ECONNREFUSED",
    "ENOTFOUND",
    "ETIMEDOUT",
    "ECONNRESET",
    "EAI_AGAIN",
    "UND_ERR_CONNECT_TIMEOUT",
  ])("%s: só o nome e o código, sem o host", (code) => {
    const expected = { name: "ConnectionError", code };

    expect(describeError(withCode(code))).toEqual(expected);
    expect(
      describeError(new DrizzleQueryError(QUERY, PARAMS, withCode(code))),
    ).toEqual(expected);
  });

  it("acha o código dentro de cause, do evento e de AggregateError", () => {
    const expected = { name: "ConnectionError", code: "ECONNREFUSED" };
    const refused = withCode("ECONNREFUSED");

    expect(
      describeError(new TypeError("fetch failed", { cause: refused })),
    ).toEqual(expected);
    expect(describeError(webSocketEvent(refused))).toEqual(expected);
    expect(describeError(new AggregateError([refused], HOST))).toEqual(
      expected,
    );
  });

  it.each([
    ["Connection terminated due to connection timeout", "CONNECTION_TIMEOUT"],
    ["timeout exceeded when trying to connect", "CONNECTION_TIMEOUT"],
    ["Connection terminated", "CONNECTION_CLOSED"],
    ["Connection terminated unexpectedly", "CONNECTION_CLOSED"],
    ["Client was closed and is not queryable", "CONNECTION_CLOSED"],
    [
      "Client has encountered a connection error and is not queryable",
      "CONNECTION_CLOSED",
    ],
    [
      `All attempts to open a WebSocket to connect to the database failed: ${HOST}`,
      "WEBSOCKET_ERROR",
    ],
  ])("mensagem do driver %j → %s", (message, code) => {
    // No timeout, a causa é o evento do WebSocket: vale o motivo mais claro.
    const error = new Error(message, { cause: webSocketEvent() });

    expect(describeError(error)).toEqual({ name: "ConnectionError", code });
  });

  it("evento do WebSocket sem motivo: WEBSOCKET_ERROR", () => {
    const expected = { name: "ConnectionError", code: "WEBSOCKET_ERROR" };
    const queryError = Object.assign(new Error(`Failed query: ${QUERY}`), {
      query: QUERY,
      params: PARAMS,
      cause: webSocketEvent(),
    });

    expect(describeError(webSocketEvent())).toEqual(expected);
    expect(describeError(queryError)).toEqual(expected);
  });

  it.each(["08006", "53300", "57P01", "57P03"])(
    "SQLSTATE de conexão %s",
    (code) => {
      expect(describeError(withCode(code))).toEqual({
        name: "ConnectionError",
        code,
      });
    },
  );

  it("não confunde outros erros com falha de conexão", () => {
    expect(describeError(postgresError())).toMatchObject({ name: "error" });
    expect(describeError(withCode("57014", "canceling statement"))).toEqual({
      name: "Error",
      code: "57014",
      message: "canceling statement",
    });
    expect(describeError(new Event("abort"))).toEqual({ name: "object" });
    expect(describeError({ code: "ECONNREFUSED" })).toEqual({ name: "object" });
  });

  it("não entra em laço com causas circulares", () => {
    const error = new Error("falhou");
    error.cause = error;

    expect(describeError(error)).toEqual({ name: "Error", message: "falhou" });
  });

  it("reconhece o erro real do driver do Neon com a porta recusada", async () => {
    // Porta 1 desta máquina: ninguém escuta, e nada sai para a rede.
    const pool = new Pool({
      connectionString: "postgresql://x:x@localhost:1/x",
    });
    const error: unknown = await pool.query("select 1").catch((e) => e);
    await pool.end();

    const description = describeError(error);
    expect(description.name).toBe("ConnectionError");
    expect(Object.keys(description)).toEqual(["name", "code"]);
  });
});

describe("formatError", () => {
  it("de uma falha de conexão, mostra o nome e o código", () => {
    const error = Object.assign(new Error("getaddrinfo ENOTFOUND host"), {
      code: "ENOTFOUND",
    });

    expect(formatError(error)).toBe("ConnectionError (código ENOTFOUND)");
  });

  it("de um erro de consulta, mostra a mensagem do Postgres e os campos", () => {
    const error = new DrizzleQueryError(QUERY, PARAMS, postgresError());

    expect(formatError(error)).toBe(
      'duplicate key value violates unique constraint "x_key" (código 23505, tabela transactions, restrição x_key)',
    );
  });

  it("de um erro comum, mostra só a mensagem", () => {
    expect(formatError(new Error("E-mail já cadastrado."))).toBe(
      "E-mail já cadastrado.",
    );
  });

  it("sem mensagem, mostra o nome", () => {
    expect(formatError(42)).toBe("number");
  });
});
