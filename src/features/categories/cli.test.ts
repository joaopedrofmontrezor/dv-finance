import { describe, expect, it } from "vitest";

import { parseSeedCategoriesArgs } from "./cli";

describe("parseSeedCategoriesArgs", () => {
  it("sem opções, usa o .env.local e pede confirmação", () => {
    expect(parseSeedCategoriesArgs([])).toEqual({
      envFile: ".env.local",
      yes: false,
    });
  });

  it.each([["--yes"], ["-y"]])("%s pula a confirmação", (flag) => {
    expect(parseSeedCategoriesArgs([flag])).toEqual({
      envFile: ".env.local",
      yes: true,
    });
  });

  it("combina --env-file e --yes, em qualquer ordem, com o -- do pnpm", () => {
    expect(
      parseSeedCategoriesArgs(["--", "--yes", "--env-file", ".env.prod-admin"]),
    ).toEqual({ envFile: ".env.prod-admin", yes: true });
    expect(
      parseSeedCategoriesArgs(["--env-file=.env.prod-admin", "-y"]),
    ).toEqual({ envFile: ".env.prod-admin", yes: true });
  });

  it("recusa opção desconhecida", () => {
    expect(() => parseSeedCategoriesArgs(["--force"])).toThrow(
      "Opção desconhecida: --force",
    );
  });
});
