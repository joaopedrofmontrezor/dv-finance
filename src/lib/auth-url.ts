import type { BetterAuthOptions } from "better-auth";

type BaseURLConfig = NonNullable<BetterAuthOptions["baseURL"]>;

// Usa BETTER_AUTH_URL, VERCEL_ENV, VERCEL_URL e VERCEL_BRANCH_URL (aceita `process.env`).
type AuthEnv = Record<string, string | undefined>;

/**
 * URL base do Better Auth em cada ambiente (SPEC §2, §9).
 *
 * - Production e local: `BETTER_AUTH_URL`, fixa.
 * - Preview da Vercel: cada deploy tem uma URL própria, então a URL vem do host da
 *   requisição, aceito só se for um dos domínios **deste deploy** (`VERCEL_BRANCH_URL`,
 *   estável por branch, e `VERCEL_URL`, única do deploy). O Better Auth também
 *   confia nesses hosts como origem. Nada de `*.vercel.app`.
 */
export function resolveAuthBaseURL(env: AuthEnv): BaseURLConfig | undefined {
  if (env.VERCEL_ENV === "preview") {
    const allowedHosts = [env.VERCEL_BRANCH_URL, env.VERCEL_URL].filter(
      (host): host is string => Boolean(host),
    );

    if (allowedHosts.length > 0) {
      return {
        allowedHosts,
        fallback: `https://${allowedHosts[0]}`,
        protocol: "https",
      };
    }
  }

  return env.BETTER_AUTH_URL || undefined;
}
