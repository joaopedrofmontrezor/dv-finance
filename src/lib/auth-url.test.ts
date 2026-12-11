import { describe, expect, it } from "vitest";

import { resolveAuthBaseURL } from "./auth-url";

describe("resolveAuthBaseURL", () => {
  it("usa BETTER_AUTH_URL no ambiente local", () => {
    expect(
      resolveAuthBaseURL({ BETTER_AUTH_URL: "http://localhost:3000" }),
    ).toBe("http://localhost:3000");
  });

  it("usa BETTER_AUTH_URL em Production, mesmo com as variáveis da Vercel", () => {
    expect(
      resolveAuthBaseURL({
        BETTER_AUTH_URL: "https://dv-finance.vercel.app",
        VERCEL_ENV: "production",
        VERCEL_URL: "dv-finance-abc123-time.vercel.app",
        VERCEL_BRANCH_URL: "dv-finance-git-main-time.vercel.app",
      }),
    ).toBe("https://dv-finance.vercel.app");
  });

  it("nas previews, aceita só os domínios do próprio deploy", () => {
    expect(
      resolveAuthBaseURL({
        VERCEL_ENV: "preview",
        VERCEL_URL: "dv-finance-abc123-time.vercel.app",
        VERCEL_BRANCH_URL: "dv-finance-git-feat-4-time.vercel.app",
      }),
    ).toEqual({
      allowedHosts: [
        "dv-finance-git-feat-4-time.vercel.app",
        "dv-finance-abc123-time.vercel.app",
      ],
      fallback: "https://dv-finance-git-feat-4-time.vercel.app",
      protocol: "https",
    });
  });

  it("nas previews, nunca libera *.vercel.app inteiro", () => {
    const config = resolveAuthBaseURL({
      VERCEL_ENV: "preview",
      VERCEL_URL: "dv-finance-abc123-time.vercel.app",
    });

    expect(config).toMatchObject({
      allowedHosts: ["dv-finance-abc123-time.vercel.app"],
    });
    expect(JSON.stringify(config)).not.toContain("*");
  });

  it("na preview sem variáveis da Vercel, cai no BETTER_AUTH_URL", () => {
    expect(
      resolveAuthBaseURL({
        VERCEL_ENV: "preview",
        BETTER_AUTH_URL: "http://localhost:3000",
      }),
    ).toBe("http://localhost:3000");
  });

  it("sem nenhuma URL, devolve undefined (o Better Auth avisa)", () => {
    expect(resolveAuthBaseURL({ BETTER_AUTH_URL: "" })).toBeUndefined();
  });
});
