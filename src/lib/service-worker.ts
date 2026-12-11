/** Prefixo dos caches do `public/sw.js` (o teste confere que é o mesmo). */
export const SW_CACHE_PREFIX = "dv-finance-";

export const SW_URL = "/sw.js";

/** O mínimo de `navigator.serviceWorker` que usamos (facilita o teste). */
export type ServiceWorkerApi = {
  controller: unknown;
  register(url: string, options: RegistrationOptions): Promise<unknown>;
  getRegistrations(): Promise<
    ReadonlyArray<{ unregister(): Promise<boolean> }>
  >;
};

/** O mínimo de `caches` que usamos. */
export type CacheStorageApi = {
  keys(): Promise<string[]>;
  delete(name: string): Promise<boolean>;
};

/**
 * Em produção, registra o service worker.
 *
 * Em desenvolvimento, faz o contrário: desregistra qualquer service worker
 * deste endereço e apaga os caches `dv-finance-*`. Assim, um SW registrado por
 * um `pnpm start` local não serve arquivos antigos durante o `pnpm dev`.
 *
 * Retorna `true` quando a página atual ainda estava sob um SW antigo e precisa
 * ser recarregada para sair dele (na recarga, já não há SW: não entra em loop).
 */
export async function syncServiceWorker({
  isProduction,
  serviceWorker,
  cacheStorage,
}: {
  isProduction: boolean;
  serviceWorker: ServiceWorkerApi;
  cacheStorage?: CacheStorageApi;
}): Promise<boolean> {
  if (isProduction) {
    await serviceWorker.register(SW_URL, {
      scope: "/",
      updateViaCache: "none",
    });
    return false;
  }

  const registrations = await serviceWorker.getRegistrations();
  await Promise.all(
    registrations.map((registration) => registration.unregister()),
  );

  if (cacheStorage) {
    const keys = await cacheStorage.keys();
    await Promise.all(
      keys
        .filter((key) => key.startsWith(SW_CACHE_PREFIX))
        .map((key) => cacheStorage.delete(key)),
    );
  }

  return Boolean(serviceWorker.controller);
}
