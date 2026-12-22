import { describe, expect, it } from "vitest";

import {
  getPasskeyRegistrationErrorMessage,
  getPasskeySignInErrorMessage,
  needsFreshSignIn,
} from "./errors";

describe("getPasskeySignInErrorMessage", () => {
  it("rate limit do Better Auth", () => {
    expect(getPasskeySignInErrorMessage({ status: 429 })).toMatch(
      /Muitas tentativas/,
    );
  });

  it.each([
    "AUTH_CANCELLED",
    "ERROR_CEREMONY_ABORTED",
    "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
  ])("cancelamento (%s) oferece a senha", (code) => {
    expect(getPasskeySignInErrorMessage({ code, status: 400 })).toBe(
      "O Face ID foi cancelado. Tente de novo ou entre com a senha.",
    );
  });

  it("passkey removida em Ajustes, mas ainda no aparelho", () => {
    expect(
      getPasskeySignInErrorMessage({ code: "PASSKEY_NOT_FOUND", status: 401 }),
    ).toMatch(/não está mais cadastrada/);
  });

  it("domínio errado", () => {
    expect(
      getPasskeySignInErrorMessage({ code: "ERROR_INVALID_RP_ID" }),
    ).toMatch(/não funciona neste endereço/);
  });

  it("qualquer outra falha cai na mensagem genérica", () => {
    expect(
      getPasskeySignInErrorMessage({ code: "AUTHENTICATION_FAILED" }),
    ).toBe(
      "Não foi possível entrar com Face ID. Tente de novo ou entre com a senha.",
    );
    expect(getPasskeySignInErrorMessage(null)).toMatch(/Não foi possível/);
  });
});

describe("getPasskeyRegistrationErrorMessage", () => {
  it("sessão antiga pede para entrar de novo", () => {
    const error = { code: "SESSION_NOT_FRESH", status: 403 };
    expect(getPasskeyRegistrationErrorMessage(error)).toMatch(
      /entre de novo com a senha/,
    );
    expect(needsFreshSignIn(error)).toBe(true);
  });

  it("aparelho que já tem passkey", () => {
    expect(
      getPasskeyRegistrationErrorMessage({
        code: "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED",
      }),
    ).toBe("Este aparelho já tem uma passkey cadastrada.");
  });

  it("cancelamento", () => {
    expect(
      getPasskeyRegistrationErrorMessage({ code: "ERROR_CEREMONY_ABORTED" }),
    ).toBe("Cadastro cancelado.");
    expect(
      getPasskeyRegistrationErrorMessage({
        code: "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
      }),
    ).toBe("Cadastro cancelado.");
  });

  it("rate limit e falha genérica", () => {
    expect(getPasskeyRegistrationErrorMessage({ status: 429 })).toMatch(
      /Muitas tentativas/,
    );
    expect(
      getPasskeyRegistrationErrorMessage({
        code: "FAILED_TO_VERIFY_REGISTRATION",
      }),
    ).toBe("Não foi possível cadastrar a passkey. Tente de novo.");
    expect(needsFreshSignIn({ code: "UNKNOWN_ERROR" })).toBe(false);
  });
});
