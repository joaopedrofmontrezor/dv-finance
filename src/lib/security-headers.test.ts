import { describe, expect, it } from "vitest";

import nextConfig from "../../next.config";
import {
  BASE_CSP,
  DISABLED_PERMISSIONS,
  HEADER_RULES,
  type HeaderRule,
} from "./security-headers";

/**
 * Monta os cabeçalhos finais de uma rota como o Next faz: aplica as regras em
 * ordem e, se a chave se repete, vale a última. Só entende os dois formatos de
 * `source` que usamos (`/:path*` e caminho literal); outro formato quebra o
 * teste de propósito, para ele ser revisto junto.
 */
function resolveHeaders(rules: HeaderRule[], pathname: string) {
  const result = new Map<string, string>();
  for (const rule of rules) {
    let matches: boolean;
    if (rule.source === "/:path*") {
      matches = true;
    } else if (!/[:*()?+]/.test(rule.source)) {
      matches = rule.source.toLowerCase() === pathname.toLowerCase();
    } else {
      throw new Error(`source não suportado pelo teste: ${rule.source}`);
    }
    if (!matches) continue;
    for (const { key, value } of rule.headers) {
      result.set(key.toLowerCase(), value);
    }
  }
  return result;
}

const SECURITY = {
  "x-frame-options": "DENY",
  "content-security-policy": BASE_CSP,
  "x-content-type-options": "nosniff",
  "referrer-policy": "same-origin",
  "permissions-policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
};

describe("next.config headers()", () => {
  it("usa as regras de security-headers", async () => {
    expect(await nextConfig.headers?.()).toEqual(HEADER_RULES);
  });
});

describe("cabeçalhos por rota", () => {
  it.each([
    "/",
    "/login",
    "/extrato",
    "/ajustes/tokens",
    "/api/transactions/apple-pay",
    "/api/auth/sign-in/email",
    "/api/health",
    "/manifest.webmanifest",
    "/offline.html",
  ])("%s recebe todos os cabeçalhos de segurança", (pathname) => {
    expect(Object.fromEntries(resolveHeaders(HEADER_RULES, pathname))).toEqual(
      SECURITY,
    );
  });

  it("/sw.js mantém os próprios cabeçalhos e recebe os de segurança", () => {
    const headers = resolveHeaders(HEADER_RULES, "/sw.js");
    expect(Object.fromEntries(headers)).toEqual({
      ...SECURITY,
      "content-type": "application/javascript; charset=utf-8",
      "cache-control": "no-cache, no-store, must-revalidate",
      "content-security-policy": "default-src 'self'; script-src 'self'",
    });
  });
});

describe("políticas", () => {
  it("CSP base impede o app de ser carregado em iframe", () => {
    expect(BASE_CSP.split("; ")).toContain("frame-ancestors 'none'");
  });

  it("CSP base não restringe scripts nem estilos (incompatível com PPR)", () => {
    expect(BASE_CSP).not.toMatch(/default-src|script-src|style-src/);
  });

  it("Permissions-Policy não desliga a área de transferência", () => {
    expect(DISABLED_PERMISSIONS).not.toContain("clipboard-write");
    expect(DISABLED_PERMISSIONS).not.toContain("clipboard-read");
  });
});
