import { DrizzleQueryError } from "drizzle-orm/errors";
import { describe, expect, it } from "vitest";

import { isUniqueViolation, PG_UNIQUE_VIOLATION } from "./errors";

const CONSTRAINT = "categories_user_type_name_active_uq";

function pgError(code: string, constraint?: string) {
  return Object.assign(new Error("duplicate key value"), { code, constraint });
}

describe("isUniqueViolation", () => {
  it("reconhece o erro do Postgres direto", () => {
    expect(
      isUniqueViolation(pgError(PG_UNIQUE_VIOLATION, CONSTRAINT), CONSTRAINT),
    ).toBe(true);
  });

  it("reconhece o erro embrulhado pelo Drizzle (no `cause`)", () => {
    const error = new DrizzleQueryError(
      "insert into categories ...",
      [],
      pgError(PG_UNIQUE_VIOLATION, CONSTRAINT),
    );
    expect(isUniqueViolation(error, CONSTRAINT)).toBe(true);
  });

  it("ignora a violação de outro índice único", () => {
    expect(
      isUniqueViolation(
        pgError(PG_UNIQUE_VIOLATION, "categories_user_key_uq"),
        CONSTRAINT,
      ),
    ).toBe(false);
  });

  it("ignora outros erros do Postgres no mesmo índice", () => {
    expect(isUniqueViolation(pgError("23514", CONSTRAINT), CONSTRAINT)).toBe(
      false,
    );
  });

  it.each([null, undefined, "erro", 42, new Error("sem código")])(
    "devolve false para %j",
    (error) => {
      expect(isUniqueViolation(error, CONSTRAINT)).toBe(false);
    },
  );

  it("não entra em laço com `cause` circular", () => {
    const error: Error & { cause?: unknown } = new Error("circular");
    error.cause = error;
    expect(isUniqueViolation(error, CONSTRAINT)).toBe(false);
  });
});
