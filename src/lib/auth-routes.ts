export const LOGIN_PATH = "/login";

/**
 * Caminhos que não exigem sessão (o caminho e tudo abaixo dele).
 * As rotas de API externas têm autenticação própria: token de API, `CRON_SECRET`.
 * Os arquivos do PWA também: o iOS e o service worker podem buscá-los sem o cookie
 * de sessão, e um redirect para o login quebraria a instalação (ou iria para o
 * cache no lugar da página offline). Imagens com extensão e outros estáticos já
 * ficam fora do `matcher` do `src/proxy.ts`.
 */
const PUBLIC_PATHS = [
  LOGIN_PATH,
  "/api/auth",
  "/api/transactions/apple-pay",
  "/api/cron",
  "/api/health",
  "/manifest.webmanifest",
  "/sw.js",
  "/offline.html",
  // Ícones gerados (`src/app/icon.tsx`, `src/app/apple-icon.tsx`), sem extensão.
  "/icon",
  "/apple-icon",
];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

const SAFE_REDIRECT_BASE = "http://dv-finance.invalid";

/**
 * Para onde voltar depois do login. Só aceita caminhos internos (evita open
 * redirect: `//evil.com`, `/\evil.com`, `https://evil.com`...). Na dúvida, `/`.
 */
export function getSafeRedirectPath(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";

  // Barras invertidas viram barras no navegador (`/\evil.com` → `//evil.com`).
  if (next.includes("\\")) return "/";

  let url: URL;
  try {
    url = new URL(next, SAFE_REDIRECT_BASE);
  } catch {
    return "/";
  }

  if (url.origin !== SAFE_REDIRECT_BASE) return "/";
  if (url.pathname === LOGIN_PATH) return "/";

  return `${url.pathname}${url.search}${url.hash}`;
}
