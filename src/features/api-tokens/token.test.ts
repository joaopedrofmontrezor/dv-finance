import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  apiTokenPrefix,
  generateApiToken,
  hashApiToken,
  isApiTokenFormat,
  parseBearerToken,
} from "./token";

const TOKEN = `dvf_${"A".repeat(20)}-_${"z9".repeat(10)}b`;

describe("generateApiToken", () => {
  it("gera dvf_ + 43 caracteres base64url", () => {
    const token = generateApiToken();
    expect(token).toMatch(/^dvf_[A-Za-z0-9_-]{43}$/);
    expect(isApiTokenFormat(token)).toBe(true);
  });

  it("gera um token diferente a cada chamada", () => {
    const tokens = new Set(Array.from({ length: 50 }, generateApiToken));
    expect(tokens.size).toBe(50);
  });
});

describe("hashApiToken", () => {
  it("é o SHA-256 em hex, sempre igual para o mesmo token", () => {
    const expected = createHash("sha256").update(TOKEN).digest("hex");
    expect(hashApiToken(TOKEN)).toBe(expected);
    expect(hashApiToken(TOKEN)).toBe(hashApiToken(TOKEN));
    expect(hashApiToken(TOKEN)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("não contém o token", () => {
    expect(hashApiToken(TOKEN)).not.toContain(TOKEN.slice(4));
  });

  it("muda se o token muda", () => {
    expect(hashApiToken(`${TOKEN.slice(0, -1)}c`)).not.toBe(
      hashApiToken(TOKEN),
    );
  });
});

describe("apiTokenPrefix", () => {
  it("guarda dvf_ + 6 caracteres", () => {
    expect(apiTokenPrefix(TOKEN)).toBe("dvf_AAAAAA");
  });
});

describe("isApiTokenFormat", () => {
  it.each([
    ["sem o dvf_", TOKEN.slice(4)],
    ["curto", TOKEN.slice(0, -1)],
    ["longo", `${TOKEN}a`],
    ["com caractere fora do base64url", `${TOKEN.slice(0, -1)}+`],
    ["com padding", `${TOKEN.slice(0, -1)}=`],
    ["vazio", ""],
  ])("recusa token %s", (_, value) => {
    expect(isApiTokenFormat(value)).toBe(false);
  });
});

describe("parseBearerToken", () => {
  it("extrai o token de Bearer <token>", () => {
    expect(parseBearerToken(`Bearer ${TOKEN}`)).toBe(TOKEN);
  });

  it("ignora maiúsculas no esquema e espaços nas pontas", () => {
    expect(parseBearerToken(`bearer ${TOKEN}`)).toBe(TOKEN);
    expect(parseBearerToken(`  BEARER   ${TOKEN}  `)).toBe(TOKEN);
  });

  it.each([
    ["ausente", null],
    ["vazio", ""],
    ["só o esquema", "Bearer"],
    ["sem esquema", TOKEN],
    ["outro esquema", `Basic ${TOKEN}`],
    ["token malformado", "Bearer dvf_curto"],
    ["com texto a mais", `Bearer ${TOKEN} extra`],
  ])("devolve null com cabeçalho %s", (_, header) => {
    expect(parseBearerToken(header)).toBeNull();
  });
});
