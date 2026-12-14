import { describe, expect, it } from "vitest";

import { type RequestHostHeaders, shortcutEndpoint } from "./endpoint";

const PRODUCTION_ENV = {
  VERCEL_ENV: "production",
  BETTER_AUTH_URL: "https://dv-finance.vercel.app",
};

function headers(partial: Partial<RequestHostHeaders>): RequestHostHeaders {
  return { host: null, forwardedHost: null, forwardedProto: null, ...partial };
}

describe("shortcutEndpoint", () => {
  it("em produção, usa o host de BETTER_AUTH_URL e não mostra aviso", () => {
    expect(
      shortcutEndpoint(
        headers({
          host: "dv-finance.vercel.app",
          forwardedHost: "dv-finance.vercel.app",
          forwardedProto: "https",
        }),
        PRODUCTION_ENV,
      ),
    ).toEqual({
      url: "https://dv-finance.vercel.app/api/transactions/apple-pay",
      isProduction: true,
    });
  });

  it("ignora a barra final de BETTER_AUTH_URL", () => {
    expect(
      shortcutEndpoint(headers({ forwardedHost: "dv-finance.vercel.app" }), {
        ...PRODUCTION_ENV,
        BETTER_AUTH_URL: "https://dv-finance.vercel.app/",
      })?.isProduction,
    ).toBe(true);
  });

  it("localhost é URL de teste, mesmo igual a BETTER_AUTH_URL", () => {
    expect(
      shortcutEndpoint(
        headers({ host: "localhost:3000", forwardedProto: "http" }),
        { BETTER_AUTH_URL: "http://localhost:3000" },
      ),
    ).toEqual({
      url: "http://localhost:3000/api/transactions/apple-pay",
      isProduction: false,
    });
  });

  it("preview da Vercel é URL de teste", () => {
    expect(
      shortcutEndpoint(
        headers({
          forwardedHost: "dv-finance-git-feat-x.vercel.app",
          forwardedProto: "https",
        }),
        { VERCEL_ENV: "preview" },
      ),
    ).toEqual({
      url: "https://dv-finance-git-feat-x.vercel.app/api/transactions/apple-pay",
      isProduction: false,
    });
  });

  it("em Production, um host diferente do de BETTER_AUTH_URL é de teste", () => {
    expect(
      shortcutEndpoint(
        headers({ forwardedHost: "dv-finance-abc123.vercel.app" }),
        PRODUCTION_ENV,
      )?.isProduction,
    ).toBe(false);
  });

  it("sem BETTER_AUTH_URL, nunca é produção", () => {
    expect(
      shortcutEndpoint(headers({ forwardedHost: "dv-finance.vercel.app" }), {
        VERCEL_ENV: "production",
      })?.isProduction,
    ).toBe(false);
  });

  it("prefere x-forwarded-host a host e usa o primeiro valor da lista", () => {
    expect(
      shortcutEndpoint(
        headers({
          host: "interno:8080",
          forwardedHost: "dv-finance.vercel.app, proxy.local",
          forwardedProto: "https, http",
        }),
        PRODUCTION_ENV,
      ),
    ).toEqual({
      url: "https://dv-finance.vercel.app/api/transactions/apple-pay",
      isProduction: true,
    });
  });

  it("sem protocolo informado: http no localhost, https no resto", () => {
    expect(shortcutEndpoint(headers({ host: "127.0.0.1:3000" }), {})?.url).toBe(
      "http://127.0.0.1:3000/api/transactions/apple-pay",
    );
    expect(shortcutEndpoint(headers({ host: "exemplo.com" }), {})?.url).toBe(
      "https://exemplo.com/api/transactions/apple-pay",
    );
  });

  it("ignora protocolo desconhecido", () => {
    expect(
      shortcutEndpoint(
        headers({ host: "exemplo.com", forwardedProto: "javascript" }),
        {},
      )?.url,
    ).toBe("https://exemplo.com/api/transactions/apple-pay");
  });

  it("deixa o host em minúsculas", () => {
    expect(
      shortcutEndpoint(headers({ forwardedHost: "DV-Finance.Vercel.App" }), {
        ...PRODUCTION_ENV,
      }),
    ).toEqual({
      url: "https://dv-finance.vercel.app/api/transactions/apple-pay",
      isProduction: true,
    });
  });

  it("sem host, ou com host malformado, devolve null", () => {
    expect(shortcutEndpoint(headers({}), {})).toBeNull();
    expect(shortcutEndpoint(headers({ host: "  " }), {})).toBeNull();
    expect(
      shortcutEndpoint(headers({ host: "evil.com/<script>" }), {}),
    ).toBeNull();
    expect(
      shortcutEndpoint(headers({ host: "user@exemplo.com" }), {}),
    ).toBeNull();
  });
});
