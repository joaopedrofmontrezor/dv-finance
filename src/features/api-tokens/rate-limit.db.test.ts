import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { apiTokenRateLimits, apiTokens } from "@/lib/db/schema";
import { insertApiToken, insertUser } from "@/test/db/fixtures";

import {
  APPLE_PAY_RATE_WINDOW_MS,
  consumeApiTokenRateLimitInDb,
  markApiTokenRateLimitedInDb,
} from "./rate-limit";

// 14/12/2026 12:00 em São Paulo.
const NOW = new Date("2026-12-14T15:00:00Z");

let tokenId: string;

beforeEach(async () => {
  const user = await insertUser();
  tokenId = (await insertApiToken(user.id)).id;
});

const at = (ms: number) => new Date(NOW.getTime() + ms);

async function consume(times: number, now = NOW) {
  let counts = { minute: 0, day: 0 };
  for (let i = 0; i < times; i++) {
    counts = await consumeApiTokenRateLimitInDb(tokenId, now);
  }
  return counts;
}

describe("consumeApiTokenRateLimitInDb", () => {
  it("conta no minuto e no dia", async () => {
    expect(await consume(3)).toEqual({ minute: 3, day: 3 });
  });

  it("um minuto novo zera só o contador do minuto", async () => {
    await consume(3);

    expect(
      await consumeApiTokenRateLimitInDb(tokenId, at(APPLE_PAY_RATE_WINDOW_MS)),
    ).toEqual({ minute: 1, day: 4 });
  });

  it("vira o dia à meia-noite de São Paulo", async () => {
    await consume(3);

    // 15/12 02:59 UTC ainda é 14/12 em São Paulo; 03:00 já é 15/12.
    expect(
      await consumeApiTokenRateLimitInDb(
        tokenId,
        new Date("2026-12-15T02:59:00Z"),
      ),
    ).toEqual({ minute: 1, day: 4 });
    expect(
      await consumeApiTokenRateLimitInDb(
        tokenId,
        new Date("2026-12-15T03:00:00Z"),
      ),
    ).toEqual({ minute: 1, day: 1 });
  });

  it("linha anterior à #85, sem o dia, recomeça o contador diário do 1", async () => {
    await db
      .insert(apiTokenRateLimits)
      .values({ tokenId, windowStart: NOW, count: 4 });

    expect(await consumeApiTokenRateLimitInDb(tokenId, at(1000))).toEqual({
      minute: 5,
      day: 1,
    });
  });

  it("chamadas simultâneas não perdem contagem", async () => {
    await Promise.all(
      Array.from({ length: 8 }, () =>
        consumeApiTokenRateLimitInDb(tokenId, NOW),
      ),
    );

    expect(await consumeApiTokenRateLimitInDb(tokenId, NOW)).toEqual({
      minute: 9,
      day: 9,
    });
  });
});

describe("markApiTokenRateLimitedInDb", () => {
  it("guarda o momento do bloqueio só no token dado", async () => {
    const other = await insertApiToken((await insertUser("Outra")).id);

    await markApiTokenRateLimitedInDb(tokenId, NOW);

    const rows = await db
      .select({ id: apiTokens.id, rateLimitedAt: apiTokens.rateLimitedAt })
      .from(apiTokens);
    expect(rows).toEqual(
      expect.arrayContaining([
        { id: tokenId, rateLimitedAt: NOW },
        { id: other.id, rateLimitedAt: null },
      ]),
    );
  });

  it("um bloqueio novo substitui o anterior", async () => {
    await markApiTokenRateLimitedInDb(tokenId, NOW);
    await markApiTokenRateLimitedInDb(tokenId, at(60_000));

    const [row] = await db
      .select({ rateLimitedAt: apiTokens.rateLimitedAt })
      .from(apiTokens)
      .where(eq(apiTokens.id, tokenId));
    expect(row.rateLimitedAt).toEqual(at(60_000));
  });
});
