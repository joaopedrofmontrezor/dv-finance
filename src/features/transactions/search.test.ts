import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import { transactions } from "@/lib/db/schema";

import { containsPattern, escapeLike, searchCondition } from "./search";

describe("escapeLike", () => {
  it("escapa %, _ e a própria barra", () => {
    expect(escapeLike("100%")).toBe("100\\%");
    expect(escapeLike("a_b")).toBe("a\\_b");
    expect(escapeLike("c:\\temp")).toBe("c:\\\\temp");
  });

  it("não mexe no resto, inclusive acentos", () => {
    expect(escapeLike("Pão de Açúcar")).toBe("Pão de Açúcar");
  });
});

describe("containsPattern", () => {
  it("procura o trecho em qualquer posição", () => {
    expect(containsPattern("uber")).toBe("%uber%");
    expect(containsPattern("50%")).toBe("%50\\%%");
  });
});

describe("searchCondition", () => {
  const dialect = new PgDialect();

  it("compara unaccent(lower(...)) dos dois lados, com o termo como parâmetro", () => {
    const query = dialect.sqlToQuery(
      searchCondition(transactions.description, "alimentacao"),
    );
    expect(query.sql).toBe(
      `unaccent(lower("transactions"."description")) like unaccent(lower($1)) escape '\\'`,
    );
    expect(query.params).toEqual(["%alimentacao%"]);
  });

  it("o termo nunca entra no SQL, nem com curingas ou aspas", () => {
    const query = dialect.sqlToQuery(
      searchCondition(transactions.description, "100%_' or 1=1 --"),
    );
    expect(query.sql).not.toContain("or 1=1");
    expect(query.params[0]).toBe("%100\\%\\_' or 1=1 --%");
  });
});
