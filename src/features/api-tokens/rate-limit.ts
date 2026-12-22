import { eq, sql } from "drizzle-orm";

import { db } from "@/lib/db";
import { apiTokenRateLimits, apiTokens } from "@/lib/db/schema";
import { todayKey } from "@/lib/dates";

/**
 * Rate limit do Apple Pay (SPEC §5.2, #74): até 10 chamadas por minuto por
 * token. Uma compra por vez fica muito abaixo disso, e um disparo duplo do
 * Atalho também; um token vazado não enche o extrato.
 */
export const APPLE_PAY_RATE_LIMIT = 10;
export const APPLE_PAY_RATE_WINDOW_MS = 60 * 1000;

/**
 * Teto diário (#85): até 100 chamadas por dia do calendário em São Paulo, por
 * token. Sem ele, um token vazado ainda lançaria 10 por minuto o dia inteiro.
 */
export const APPLE_PAY_DAILY_LIMIT = 100;

/** Chamadas do token, contando a atual, na janela do minuto e no dia. */
export type RateLimitCounts = { minute: number; day: number };

/**
 * Conta mais uma chamada do token e devolve quantas já houve na janela do
 * minuto e no dia (São Paulo), contando esta. A janela do minuto é fixa:
 * começa na primeira chamada depois da anterior terminar.
 */
export type ConsumeApiTokenRateLimit = (
  tokenId: string,
  now: Date,
) => Promise<RateLimitCounts>;

/**
 * Um upsert só, atômico: chamadas simultâneas em instâncias diferentes da
 * Vercel não perdem contagem. O `set` do `on conflict` lê os valores antigos
 * da linha, então as expressões veem a mesma `window_start` e o mesmo
 * `day_key`. Linhas anteriores à #85 têm `day_key` nulo e recomeçam do 1.
 */
export const consumeApiTokenRateLimitInDb: ConsumeApiTokenRateLimit = async (
  tokenId,
  now,
) => {
  const nowAt = sql`${now.toISOString()}::timestamptz`;
  const expiredBefore = new Date(now.getTime() - APPLE_PAY_RATE_WINDOW_MS);
  const expired = sql`${apiTokenRateLimits.windowStart} <= ${expiredBefore.toISOString()}::timestamptz`;
  const today = todayKey(now);
  const sameDay = sql`${apiTokenRateLimits.dayKey} = ${today}::date`;
  const [row] = await db
    .insert(apiTokenRateLimits)
    .values({
      tokenId,
      windowStart: now,
      count: 1,
      dayKey: today,
      dayCount: 1,
    })
    .onConflictDoUpdate({
      target: apiTokenRateLimits.tokenId,
      set: {
        windowStart: sql`case when ${expired} then ${nowAt} else ${apiTokenRateLimits.windowStart} end`,
        count: sql`case when ${expired} then 1 else ${apiTokenRateLimits.count} + 1 end`,
        dayKey: sql`${today}::date`,
        dayCount: sql`case when ${sameDay} then ${apiTokenRateLimits.dayCount} + 1 else 1 end`,
      },
    })
    .returning({
      minute: apiTokenRateLimits.count,
      day: apiTokenRateLimits.dayCount,
    });
  return row;
};

/**
 * Guarda o início de um bloqueio (#85), para Ajustes → Tokens de API avisar.
 * O `tokenId` vem da autenticação, nunca do cliente.
 */
export async function markApiTokenRateLimitedInDb(
  tokenId: string,
  at: Date,
): Promise<void> {
  await db
    .update(apiTokens)
    .set({ rateLimitedAt: at })
    .where(eq(apiTokens.id, tokenId));
}
