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

describe("formatError", () => {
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
