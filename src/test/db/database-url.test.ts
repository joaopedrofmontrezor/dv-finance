import { describe, expect, it } from "vitest";

import {
  DEFAULT_TEST_DATABASE_URL,
  resolveTestDatabaseUrl,
} from "./database-url";

describe("resolveTestDatabaseUrl", () => {
  it("usa o Postgres do compose.yaml quando a variável está vazia", () => {
    expect(resolveTestDatabaseUrl("")).toBe(DEFAULT_TEST_DATABASE_URL);
  });

  it.each([
    "postgresql://u:p@localhost:5432/ci_test",
    "postgres://u:p@127.0.0.1/app_test",
    "postgresql://u:p@[::1]:5433/app_test",
  ])("aceita um banco local de teste: %s", (url) => {
    expect(resolveTestDatabaseUrl(url)).toBe(url);
  });

  it.each([
    ["host remoto", "postgresql://u:p@ep-x.sa-east-1.aws.neon.tech/app_test"],
    [
      "host que só começa com localhost",
      "postgresql://u:p@localhost.x.com/a_test",
    ],
    [
      "host trocado por parâmetro",
      "postgresql://u:p@localhost/a_test?host=x.com",
    ],
    ["banco sem _test", "postgresql://u:p@localhost/neondb"],
    ["sem banco", "postgresql://u:p@localhost"],
    ["outro protocolo", "http://localhost/a_test"],
    ["texto qualquer", "nao-e-url"],
  ])("recusa %s, sem mostrar a URL", (_, url) => {
    expect(() => resolveTestDatabaseUrl(url)).toThrow(/TEST_DATABASE_URL/);
    expect(() => resolveTestDatabaseUrl(url)).not.toThrow(url);
  });
});
