import { describe, expect, it } from "vitest";

import {
  changePasswordSchema,
  createUserSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "./schemas";

function messages(result: {
  success: boolean;
  error?: { issues: { message: string }[] };
}) {
  return result.error?.issues.map((issue) => issue.message) ?? [];
}

describe("changePasswordSchema", () => {
  it("normaliza o e-mail (espaços e maiúsculas)", () => {
    expect(
      changePasswordSchema.parse({
        email: "  Ana@Exemplo.COM ",
        password: "senha-nova-123",
      }),
    ).toEqual({ email: "ana@exemplo.com", password: "senha-nova-123" });
  });

  it("não mexe na senha (espaços contam)", () => {
    const password = " com espaco ";
    expect(
      changePasswordSchema.parse({ email: "ana@exemplo.com", password })
        .password,
    ).toBe(password);
  });

  it("recusa e-mail inválido", () => {
    const result = changePasswordSchema.safeParse({
      email: "ana",
      password: "senha-nova-123",
    });
    expect(messages(result)).toEqual(["Informe um e-mail válido."]);
  });

  it(`aceita senha com ${PASSWORD_MIN_LENGTH} e ${PASSWORD_MAX_LENGTH} caracteres`, () => {
    for (const length of [PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH]) {
      expect(
        changePasswordSchema.safeParse({
          email: "ana@exemplo.com",
          password: "a".repeat(length),
        }).success,
      ).toBe(true);
    }
  });

  it("recusa senha curta demais", () => {
    const result = changePasswordSchema.safeParse({
      email: "ana@exemplo.com",
      password: "a".repeat(PASSWORD_MIN_LENGTH - 1),
    });
    expect(messages(result)).toEqual([
      `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`,
    ]);
  });

  it("recusa senha longa demais", () => {
    const result = changePasswordSchema.safeParse({
      email: "ana@exemplo.com",
      password: "a".repeat(PASSWORD_MAX_LENGTH + 1),
    });
    expect(messages(result)).toEqual([
      `A senha pode ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
    ]);
  });
});

describe("createUserSchema", () => {
  it("usa as mesmas regras de senha", () => {
    const result = createUserSchema.safeParse({
      name: "Ana",
      email: "ana@exemplo.com",
      password: "curta",
    });
    expect(messages(result)).toEqual([
      `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`,
    ]);
  });
});
