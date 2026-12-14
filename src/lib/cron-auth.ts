import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Se a chamada a `/api/cron/*` traz `Authorization: Bearer <CRON_SECRET>`
 * (é o que a Vercel envia). Sem segredo configurado, recusa tudo. Compara os
 * hashes em tempo constante, para o tempo de resposta não revelar o segredo.
 * Nunca logar o cabeçalho.
 */
export function isCronAuthorized(
  authorization: string | null,
  secret: string | undefined,
): boolean {
  if (!secret || !authorization) return false;
  const received = createHash("sha256").update(authorization).digest();
  const expected = createHash("sha256").update(`Bearer ${secret}`).digest();
  return timingSafeEqual(received, expected);
}
