import { sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { apiTokenRateLimits } from "@/lib/db/schema";

/**
 * Rate limit do Apple Pay (SPEC §5.2, #74): até 10 chamadas por minuto por
 * token. Uma compra por vez fica muito abaixo disso, e um disparo duplo do
 * Atalho também; um token vazado não enche o extrato.
 */
export const APPLE_PAY_RATE_LIMIT = 10;
export const APPLE_PAY_RATE_WINDOW_MS = 60 * 1000;

/**
 * Conta mais uma chamada do token e devolve quantas já houve na janela atual,
 * contando esta. Janela fixa: começa na primeira chamada depois da anterior
 * terminar.
 */
export type ConsumeApiTokenRateLimit = (
  tokenId: string,
  now: Date,
) => Promise<number>;

/**
 * Um upsert só, atômico: chamadas simultâneas em instâncias diferentes da
 * Vercel não perdem contagem. O `set` do `on conflict` lê os valores antigos
 * da linha, então as duas expressões veem a mesma `window_start`.
 */
export const consumeApiTokenRateLimitInDb: ConsumeApiTokenRateLimit = async (
  tokenId,
  now,
) => {
  const nowAt = sql`${now.toISOString()}::timestamptz`;
  const expiredBefore = new Date(now.getTime() - APPLE_PAY_RATE_WINDOW_MS);
  const expired = sql`${apiTokenRateLimits.windowStart} <= ${expiredBefore.toISOString()}::timestamptz`;
  const [row] = await db
    .insert(apiTokenRateLimits)
    .values({ tokenId, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: apiTokenRateLimits.tokenId,
      set: {
        windowStart: sql`case when ${expired} then ${nowAt} else ${apiTokenRateLimits.windowStart} end`,
        count: sql`case when ${expired} then 1 else ${apiTokenRateLimits.count} + 1 end`,
      },
    })
    .returning({ count: apiTokenRateLimits.count });
  return row.count;
};
