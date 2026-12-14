/** Caminho do endpoint que o Atalho do iPhone chama (SPEC §5.2). */
export const APPLE_PAY_ENDPOINT_PATH = "/api/transactions/apple-pay";

/** Cabeçalhos da requisição que dizem em qual host o app está aberto. */
export type RequestHostHeaders = {
  host: string | null;
  forwardedHost: string | null;
  forwardedProto: string | null;
};

// Usa BETTER_AUTH_URL e VERCEL_ENV (aceita `process.env`).
type EndpointEnv = Record<string, string | undefined>;

export type ShortcutEndpoint = {
  url: string;
  /**
   * `false` em localhost, previews ou qualquer host diferente do de produção:
   * a tela avisa que a URL é de teste.
   */
  isProduction: boolean;
};

// Só nome de host (e porta). Qualquer outra coisa no cabeçalho é ignorada.
const HOST = /^[a-z0-9.-]+(:\d{1,5})?$/i;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * URL do endpoint do Apple Pay a partir do host da requisição: a mesma em que
 * o app está aberto (local, preview ou produção), sem variável nova.
 *
 * É produção só quando o deploy é o de Production da Vercel **e** o host é o
 * de `BETTER_AUTH_URL`. Localmente `BETTER_AUTH_URL` é `localhost`, por isso
 * comparar só o host não bastaria. Sem host válido, devolve `null`.
 */
export function shortcutEndpoint(
  headers: RequestHostHeaders,
  env: EndpointEnv,
): ShortcutEndpoint | null {
  const host = firstValue(headers.forwardedHost) ?? firstValue(headers.host);
  if (!host || !HOST.test(host)) return null;

  const forwardedProto = firstValue(headers.forwardedProto)?.toLowerCase();
  const protocol =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : LOCAL_HOST.test(host)
        ? "http"
        : "https";

  const origin = `${protocol}://${host.toLowerCase()}`;

  return {
    url: `${origin}${APPLE_PAY_ENDPOINT_PATH}`,
    isProduction:
      env.VERCEL_ENV === "production" &&
      origin === originOf(env.BETTER_AUTH_URL),
  };
}

/** `"a, b"` → `"a"`; vazio → `null`. Proxies podem encadear valores. */
function firstValue(value: string | null): string | null {
  const first = value?.split(",")[0]?.trim();
  return first ? first : null;
}

function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}
