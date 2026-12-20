import { describe, expect, it, vi } from "vitest";

import { authenticateApiToken, type MarkApiTokenUsed } from "./authenticate";
import { generateApiToken, hashApiToken } from "./token";

const NOW = new Date("2026-12-14T15:00:00Z");

function request(authorization?: string) {
  return new Request("https://app.test/api/transactions/apple-pay", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  });
}

/**
 * Banco falso: guarda tokens pelo hash, como o real, e marca o uso só dos não
 * revogados.
 */
function fakeStore(
  rows: {
    tokenHash: string;
    userId: string;
    tokenId: string;
    revoked?: boolean;
  }[],
) {
  const lastUsed = new Map<string, Date>();
  const markUsed = vi.fn<MarkApiTokenUsed>(async (tokenHash, now) => {
    const row = rows.find((r) => r.tokenHash === tokenHash && !r.revoked);
    if (!row) return null;
    lastUsed.set(tokenHash, now);
    return { userId: row.userId, tokenId: row.tokenId };
  });
  return { markUsed, lastUsed };
}

describe("authenticateApiToken", () => {
  const token = generateApiToken();
  const tokenHash = hashApiToken(token);

  it("devolve o dono e o id de um token válido e marca o último uso", async () => {
    const store = fakeStore([
      { tokenHash, userId: "user-1", tokenId: "token-1" },
    ]);

    const authenticated = await authenticateApiToken(
      request(`Bearer ${token}`),
      store.markUsed,
      NOW,
    );

    expect(authenticated).toEqual({ userId: "user-1", tokenId: "token-1" });
    expect(store.lastUsed.get(tokenHash)).toEqual(NOW);
  });

  it("busca pelo hash, nunca pelo token", async () => {
    const store = fakeStore([
      { tokenHash, userId: "user-1", tokenId: "token-1" },
    ]);

    await authenticateApiToken(request(`Bearer ${token}`), store.markUsed, NOW);

    expect(store.markUsed).toHaveBeenCalledOnce();
    expect(store.markUsed).toHaveBeenCalledWith(tokenHash, NOW);
    expect(JSON.stringify(store.markUsed.mock.calls)).not.toContain(token);
  });

  it("recusa token revogado e não marca uso", async () => {
    const store = fakeStore([
      {
        tokenHash,
        userId: "user-1",
        tokenId: "token-1",
        revoked: true,
      },
    ]);

    const userId = await authenticateApiToken(
      request(`Bearer ${token}`),
      store.markUsed,
      NOW,
    );

    expect(userId).toBeNull();
    expect(store.lastUsed.size).toBe(0);
  });

  it("recusa token desconhecido", async () => {
    const store = fakeStore([
      { tokenHash, userId: "user-1", tokenId: "token-1" },
    ]);

    const userId = await authenticateApiToken(
      request(`Bearer ${generateApiToken()}`),
      store.markUsed,
      NOW,
    );

    expect(userId).toBeNull();
  });

  it.each([
    ["sem cabeçalho", undefined],
    ["com outro esquema", `Basic ${token}`],
    ["com token malformado", "Bearer dvf_curto"],
  ])("devolve null %s, sem ir ao banco", async (_, header) => {
    const store = fakeStore([
      { tokenHash, userId: "user-1", tokenId: "token-1" },
    ]);

    const userId = await authenticateApiToken(
      request(header),
      store.markUsed,
      NOW,
    );

    expect(userId).toBeNull();
    expect(store.markUsed).not.toHaveBeenCalled();
  });

  it("deixa o erro do banco subir", async () => {
    const markUsed = vi.fn<MarkApiTokenUsed>(async () => {
      throw new Error("db fora");
    });

    await expect(
      authenticateApiToken(request(`Bearer ${token}`), markUsed, NOW),
    ).rejects.toThrow("db fora");
  });
});
