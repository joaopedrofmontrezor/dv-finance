import { describe, expect, it } from "vitest";

import {
  isSessionFresh,
  resolvePasskeyConfig,
  SESSION_FRESH_AGE_SECONDS,
} from "./passkey-config";

describe("resolvePasskeyConfig", () => {
  it("em Production, usa exatamente o host do BETTER_AUTH_URL como rpID", () => {
    expect(
      resolvePasskeyConfig({
        BETTER_AUTH_URL: "https://dv-finance.vercel.app",
        VERCEL_ENV: "production",
        VERCEL_URL: "dv-finance-abc123-time.vercel.app",
        VERCEL_BRANCH_URL: "dv-finance-git-main-time.vercel.app",
      }),
    ).toEqual({
      rpID: "dv-finance.vercel.app",
      origin: "https://dv-finance.vercel.app",
    });
  });

  it("no ambiente local, usa localhost com a porta na origem", () => {
    expect(
      resolvePasskeyConfig({ BETTER_AUTH_URL: "http://localhost:3000" }),
    ).toEqual({ rpID: "localhost", origin: "http://localhost:3000" });
  });

  it("ignora caminho e barra final do BETTER_AUTH_URL", () => {
    expect(
      resolvePasskeyConfig({
        BETTER_AUTH_URL: "https://dv-finance.vercel.app/",
      }),
    ).toEqual({
      rpID: "dv-finance.vercel.app",
      origin: "https://dv-finance.vercel.app",
    });
  });

  it("fica desligada nas previews, mesmo com BETTER_AUTH_URL", () => {
    expect(
      resolvePasskeyConfig({
        BETTER_AUTH_URL: "https://dv-finance.vercel.app",
        VERCEL_ENV: "preview",
        VERCEL_URL: "dv-finance-abc123-time.vercel.app",
        VERCEL_BRANCH_URL: "dv-finance-git-feat-75-time.vercel.app",
      }),
    ).toBeNull();
  });

  it("fica desligada sem BETTER_AUTH_URL ou com uma URL inválida", () => {
    expect(resolvePasskeyConfig({})).toBeNull();
    expect(resolvePasskeyConfig({ BETTER_AUTH_URL: "" })).toBeNull();
    expect(resolvePasskeyConfig({ BETTER_AUTH_URL: "não é url" })).toBeNull();
  });
});

describe("isSessionFresh", () => {
  const createdAt = new Date("2026-12-22T12:00:00Z");

  it("aceita a sessão criada há menos de 24 horas", () => {
    expect(isSessionFresh(createdAt, createdAt)).toBe(true);
    expect(isSessionFresh(createdAt, new Date("2026-12-23T11:59:59Z"))).toBe(
      true,
    );
  });

  it("recusa a partir de 24 horas, como o plugin", () => {
    expect(SESSION_FRESH_AGE_SECONDS).toBe(86_400);
    expect(isSessionFresh(createdAt, new Date("2026-12-23T12:00:00Z"))).toBe(
      false,
    );
  });
});
