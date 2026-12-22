import { describe, expect, it } from "vitest";

import { passkeyIdSchema, passkeyNameSchema } from "./schemas";

describe("passkeyNameSchema", () => {
  it("aceita o nome e tira os espaços das pontas", () => {
    expect(passkeyNameSchema.parse("  iPhone  ")).toBe("iPhone");
  });

  it("recusa nome vazio ou só com espaços", () => {
    expect(passkeyNameSchema.safeParse("").success).toBe(false);
    expect(passkeyNameSchema.safeParse("   ").error?.issues[0]?.message).toBe(
      "Informe um nome.",
    );
  });

  it("aceita até 50 caracteres", () => {
    expect(passkeyNameSchema.safeParse("a".repeat(50)).success).toBe(true);
    expect(
      passkeyNameSchema.safeParse("a".repeat(51)).error?.issues[0]?.message,
    ).toBe("O nome pode ter no máximo 50 caracteres.");
  });
});

describe("passkeyIdSchema", () => {
  it("aceita o id em texto do Better Auth", () => {
    expect(passkeyIdSchema.parse("Xb3kQ9vLr2mN8pT1")).toBe("Xb3kQ9vLr2mN8pT1");
  });

  it("recusa o que não é texto ou é vazio", () => {
    expect(passkeyIdSchema.safeParse("").success).toBe(false);
    expect(passkeyIdSchema.safeParse(42).success).toBe(false);
    expect(passkeyIdSchema.safeParse(undefined).success).toBe(false);
  });
});
