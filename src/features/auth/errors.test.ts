import { describe, expect, it } from "vitest";

import { getSignInErrorMessage } from "./errors";

describe("getSignInErrorMessage", () => {
  it("credenciais erradas", () => {
    expect(
      getSignInErrorMessage({
        status: 401,
        code: "INVALID_EMAIL_OR_PASSWORD",
      }),
    ).toBe("E-mail ou senha incorretos.");
  });

  it("401 sem código também é credencial errada", () => {
    expect(getSignInErrorMessage({ status: 401 })).toBe(
      "E-mail ou senha incorretos.",
    );
  });

  it("e-mail inválido", () => {
    expect(getSignInErrorMessage({ status: 400, code: "INVALID_EMAIL" })).toBe(
      "Informe um e-mail válido.",
    );
  });

  it("rate limit tem prioridade sobre o código", () => {
    expect(
      getSignInErrorMessage({
        status: 429,
        code: "INVALID_EMAIL_OR_PASSWORD",
      }),
    ).toMatch(/Muitas tentativas/);
  });

  it.each([{ status: 500 }, { status: 403, code: "OUTRO" }, null, undefined])(
    "erro desconhecido (%o) vira mensagem genérica",
    (error) => {
      expect(getSignInErrorMessage(error)).toBe(
        "Não foi possível entrar agora. Tente de novo em instantes.",
      );
    },
  );
});
