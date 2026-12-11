// Service worker do DV Finance (registrado por `ServiceWorkerRegister`).
//
// Regra de ouro (SPEC §9): só assets estáticos vão para o cache. Páginas e
// `/api` têm dados financeiros: vão sempre à rede e nunca são guardados.
//
// - Navegação: sempre pela rede. Sem rede, mostra `/offline.html`.
// - `/_next/static/*` (nomes com hash, imutáveis): cache primeiro.
// - Todo o resto (`/api`, dados RSC, Server Actions, POST...): não intercepta.
//
// Ao mudar este arquivo ou o `offline.html`, suba o CACHE_VERSION.

const CACHE_VERSION = "v1";
const CACHE_PREFIX = "dv-finance-";
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const OFFLINE_URL = "/offline.html";
// Os chunks antigos se acumulam a cada deploy: guarda só os mais recentes.
const MAX_STATIC_ENTRIES = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) => key.startsWith(CACHE_PREFIX) && key !== STATIC_CACHE,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => offlinePage()));
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(event, request));
  }
});

async function offlinePage() {
  const cached = await caches.match(OFFLINE_URL);
  return cached ?? Response.error();
}

async function cacheFirst(event, request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    event.waitUntil(
      cache.put(request, response.clone()).then(() => trimCache(cache)),
    );
  }
  return response;
}

async function trimCache(cache) {
  const keys = await cache.keys();
  const excess = keys
    .filter((key) => new URL(key.url).pathname !== OFFLINE_URL)
    .slice(0, Math.max(0, keys.length - MAX_STATIC_ENTRIES));
  await Promise.all(excess.map((key) => cache.delete(key)));
}
