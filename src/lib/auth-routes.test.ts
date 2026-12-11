import { describe, expect, it } from "vitest";

import { getSafeRedirectPath, isPublicPath } from "./auth-routes";

describe("isPublicPath", () => {
  it.each([
    "/login",
    "/api/auth/sign-in/email",
    "/api/auth/get-session",
    "/api/transactions/apple-pay",
    "/api/cron/recurring",
    "/api/health",
    // Arquivos do PWA: o iOS pode buscá-los sem cookie.
    "/manifest.webmanifest",
    "/sw.js",
    "/offline.html",
    "/icon/192",
    "/icon/512",
    "/apple-icon",
  ])("%s é público", (pathname) => {
    expect(isPublicPath(pathname)).toBe(true);
  });

  it.each([
    "/",
    "/extrato",
    "/relatorios",
    "/metas",
    "/ajustes",
    "/login-falso",
    "/api/authx",
    "/api/transactions",
    "/api/transactions/apple-pay-x",
    "/api/outra-rota",
    "/manifest.webmanifest.bak",
    "/sw.js.map",
    "/offline",
    "/icons",
    "/iconx",
    "/apple-icon-falso",
  ])("%s exige sessão", (pathname) => {
    expect(isPublicPath(pathname)).toBe(false);
  });
});

describe("getSafeRedirectPath", () => {
  it.each([
    ["/extrato", "/extrato"],
    ["/extrato?periodo=mes&data=2026-12", "/extrato?periodo=mes&data=2026-12"],
    ["/relatorios#mensal", "/relatorios#mensal"],
    ["/", "/"],
  ])("aceita o caminho interno %s", (next, expected) => {
    expect(getSafeRedirectPath(next)).toBe(expected);
  });

  it.each([
    undefined,
    null,
    123,
    "",
    "extrato",
    "https://evil.com",
    "//evil.com",
    "//evil.com/extrato",
    "/\\evil.com",
    "/\\/evil.com",
    "javascript:alert(1)",
    "/login",
    "/login?next=/extrato",
  ])("recusa %s e volta para /", (next) => {
    expect(getSafeRedirectPath(next)).toBe("/");
  });
});
