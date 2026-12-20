import { describe, expect, it } from "vitest";

import { getErrorDigest } from "./error-digest";

describe("getErrorDigest", () => {
  it("devolve o digest de um erro do servidor", () => {
    const error = Object.assign(new Error("An error occurred"), {
      digest: "2853547217",
    });
    expect(getErrorDigest(error)).toBe("2853547217");
  });

  it("tira espaços das pontas", () => {
    expect(getErrorDigest({ digest: "  abc123 " })).toBe("abc123");
  });

  it("ignora erro sem digest", () => {
    expect(getErrorDigest(new Error("falhou"))).toBeUndefined();
  });

  it("ignora digest vazio ou que não é texto", () => {
    expect(getErrorDigest({ digest: "" })).toBeUndefined();
    expect(getErrorDigest({ digest: "   " })).toBeUndefined();
    expect(getErrorDigest({ digest: 123 })).toBeUndefined();
  });

  it("aceita qualquer valor lançado", () => {
    expect(getErrorDigest("falhou")).toBeUndefined();
    expect(getErrorDigest(undefined)).toBeUndefined();
    expect(getErrorDigest(null)).toBeUndefined();
    expect(getErrorDigest(42)).toBeUndefined();
  });
});
