import { describe, expect, it } from "vitest";

import { API_TOKEN_NAME_MAX_LENGTH, apiTokenNameSchema } from "./schemas";

describe("apiTokenNameSchema", () => {
  it("aceita e tira os espaços das pontas", () => {
    expect(apiTokenNameSchema.parse("  Atalho iPhone ")).toBe("Atalho iPhone");
  });

  it.each([
    ["vazio", ""],
    ["só espaços", "   "],
    ["longo demais", "a".repeat(API_TOKEN_NAME_MAX_LENGTH + 1)],
    ["que não é texto", 42],
  ])("recusa nome %s", (_, value) => {
    expect(apiTokenNameSchema.safeParse(value).success).toBe(false);
  });

  it("aceita o tamanho máximo", () => {
    const name = "a".repeat(API_TOKEN_NAME_MAX_LENGTH);
    expect(apiTokenNameSchema.parse(name)).toBe(name);
  });
});
