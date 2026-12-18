/**
 * Cabeçalhos HTTP do `next.config.ts` (`headers()`). Ficam aqui para o teste
 * conferir a mesma lista que o Next usa. Ver SPEC §9 e #69.
 */

export type HeaderRule = {
  source: string;
  headers: { key: string; value: string }[];
};

/**
 * CSP só com diretivas que não restringem scripts nem estilos. A CSP completa
 * (com nonce ou hashes) esbarra no Partial Prerendering e fica para outra issue.
 */
export const BASE_CSP = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join("; ");

/**
 * Recursos do navegador que o app não usa. A área de transferência continua
 * liberada: o `CopyField` usa `navigator.clipboard.writeText`. O Atalho do
 * Apple Pay só faz POST na API, sem a Payment Request API.
 */
export const DISABLED_PERMISSIONS = [
  "camera",
  "microphone",
  "geolocation",
  "payment",
  "usb",
  "browsing-topics",
] as const;

export const SECURITY_HEADERS = [
  // Contra clickjacking: `X-Frame-Options` para navegadores antigos e
  // `frame-ancestors` para os atuais.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: BASE_CSP },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: DISABLED_PERMISSIONS.map((feature) => `${feature}=()`).join(", "),
  },
];

/**
 * Ordem importa: quando duas regras casam com a mesma rota e repetem a chave,
 * vale a última. Por isso a regra do `/sw.js` vem depois da global, e a CSP
 * dele substitui a `BASE_CSP`.
 */
export const HEADER_RULES: HeaderRule[] = [
  {
    source: "/:path*",
    headers: SECURITY_HEADERS,
  },
  {
    // O navegador sempre confere se há versão nova do service worker.
    source: "/sw.js",
    headers: [
      {
        key: "Content-Type",
        value: "application/javascript; charset=utf-8",
      },
      {
        key: "Cache-Control",
        value: "no-cache, no-store, must-revalidate",
      },
      {
        key: "Content-Security-Policy",
        value: "default-src 'self'; script-src 'self'",
      },
    ],
  },
];
