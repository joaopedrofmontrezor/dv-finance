import { describe, expect, it } from "vitest";

import { describeDatabaseUrl, isYes, parseEnvFileArg } from "./cli";

describe("parseEnvFileArg", () => {
  it("sem opção, usa o .env.local", () => {
    expect(parseEnvFileArg([])).toBe(".env.local");
  });

  it("aceita --env-file <arquivo>", () => {
    expect(parseEnvFileArg(["--env-file", ".env.prod-admin"])).toBe(
      ".env.prod-admin",
    );
  });

  it("aceita --env-file=<arquivo>", () => {
    expect(parseEnvFileArg(["--env-file=.env.prod-admin"])).toBe(
      ".env.prod-admin",
    );
  });

  it("ignora o -- que o pnpm repassa", () => {
    expect(parseEnvFileArg(["--", "--env-file", ".env.prod-admin"])).toBe(
      ".env.prod-admin",
    );
  });

  it.each([
    [["--env-file"]],
    [["--env-file", "--outra"]],
    [["--env-file="]],
    [["--prod"]],
    [[".env.prod-admin"]],
  ])("recusa %o", (argv) => {
    expect(() => parseEnvFileArg(argv)).toThrow();
  });
});

describe("describeDatabaseUrl", () => {
  it("mostra host e banco, sem usuário nem senha", () => {
    const description = describeDatabaseUrl(
      "postgresql://neondb_owner:s3nh4-secreta@ep-cool-name-a1b2c3-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require",
    );

    expect(description).toBe(
      "ep-cool-name-a1b2c3-pooler.sa-east-1.aws.neon.tech/neondb",
    );
    expect(description).not.toContain("neondb_owner");
    expect(description).not.toContain("s3nh4");
  });

  it("mantém a porta", () => {
    expect(describeDatabaseUrl("postgresql://u:p@localhost:5432/app")).toBe(
      "localhost:5432/app",
    );
  });

  it("recusa URL inválida", () => {
    expect(() => describeDatabaseUrl("não é url")).toThrow(
      "DATABASE_URL inválida.",
    );
  });
});

describe("isYes", () => {
  it.each(["s", "S", "sim", "Sim", " SIM "])("confirma com %j", (answer) => {
    expect(isYes(answer)).toBe(true);
  });

  it.each(["", "n", "nao", "y", "yes", "si", "sim!", "s s"])(
    "cancela com %j",
    (answer) => {
      expect(isYes(answer)).toBe(false);
    },
  );
});
