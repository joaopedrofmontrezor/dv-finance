"use client";

import { useEffect } from "react";

import { syncServiceWorker } from "@/lib/service-worker";

/**
 * Registra o service worker (`public/sw.js`) em produção. Em desenvolvimento,
 * remove SWs e caches deixados por um `pnpm start` local (ver
 * `syncServiceWorker`): o cache atrapalharia o recarregamento do código.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const isProduction = process.env.NODE_ENV === "production";

    syncServiceWorker({
      isProduction,
      serviceWorker: navigator.serviceWorker,
      cacheStorage: "caches" in window ? caches : undefined,
    })
      .then((mustReload) => {
        if (mustReload) window.location.reload();
      })
      .catch((error: unknown) => {
        console.error(
          isProduction
            ? "Falha ao registrar o service worker."
            : "Falha ao remover o service worker.",
          error,
        );
      });
  }, []);

  return null;
}
