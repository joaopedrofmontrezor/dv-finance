import { readFileSync } from "node:fs";
import vm from "node:vm";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { SW_CACHE_PREFIX, SW_URL, syncServiceWorker } from "./service-worker";

/**
 * Roda o `public/sw.js` de verdade num contexto simulado (self, caches, fetch)
 * e confere a regra da SPEC §9: páginas e `/api` nunca vão para o cache.
 * No fim, testa o registro (produção) e a limpeza (desenvolvimento).
 */

const ORIGIN = "https://dv-finance.test";
const SW_SOURCE = readFileSync(
  new URL("../../public/sw.js", import.meta.url),
  "utf-8",
);

type FakeRequest = { url: string; method: string; mode: string };
type Listener = (event: unknown) => void;

function toUrl(input: string | { url: string }) {
  return new URL(typeof input === "string" ? input : input.url, ORIGIN).href;
}

function createCacheStorage(fetchFn: (input: unknown) => Promise<Response>) {
  const stores = new Map<string, Map<string, Response>>();

  function openSync(name: string) {
    let store = stores.get(name);
    if (!store) {
      store = new Map();
      stores.set(name, store);
    }
    const cache = {
      async match(input: string | { url: string }) {
        return store.get(toUrl(input))?.clone();
      },
      async put(input: string | { url: string }, response: Response) {
        store.set(toUrl(input), response);
      },
      async add(input: string | { url: string }) {
        const response = await fetchFn(input);
        if (!response.ok) throw new TypeError("Resposta inválida");
        store.set(toUrl(input), response);
      },
      async keys() {
        return [...store.keys()].map((url) => ({ url }));
      },
      async delete(input: string | { url: string }) {
        return store.delete(toUrl(input));
      },
    };
    return cache;
  }

  return {
    stores,
    storage: {
      async open(name: string) {
        return openSync(name);
      },
      async keys() {
        return [...stores.keys()];
      },
      async delete(name: string) {
        return stores.delete(name);
      },
      async match(input: string | { url: string }) {
        for (const store of stores.values()) {
          const hit = store.get(toUrl(input));
          if (hit) return hit.clone();
        }
        return undefined;
      },
    },
  };
}

function setup() {
  const listeners = new Map<string, Listener>();
  const fetchMock = vi.fn<(input: unknown) => Promise<Response>>(
    async (input) => new Response(`rede:${toUrl(input as string)}`),
  );
  const { stores, storage } = createCacheStorage((input) => fetchMock(input));

  // `Request` do Node não aceita URL relativa; no service worker, aceita.
  class SwRequest extends Request {
    constructor(input: string, init?: RequestInit) {
      super(new URL(input, ORIGIN), init);
    }
  }

  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, listener: Listener) =>
      listeners.set(type, listener),
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };

  vm.runInNewContext(SW_SOURCE, {
    self,
    caches: storage,
    fetch: (input: unknown) => fetchMock(input),
    URL,
    Request: SwRequest,
    Response,
    Promise,
    Math,
  });

  async function dispatch(type: string, extra: object = {}) {
    const pending: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    const event = {
      ...extra,
      waitUntil: (promise: Promise<unknown>) => pending.push(promise),
      respondWith: (promise: Promise<Response>) => {
        response = promise;
      },
    };
    listeners.get(type)?.(event);
    const result = response ? await response : undefined;
    await Promise.all(pending);
    return result;
  }

  function fetchEvent(
    path: string,
    { method = "GET", mode = "cors" }: Partial<FakeRequest> = {},
  ) {
    const request: FakeRequest = {
      url: new URL(path, ORIGIN).href,
      method,
      mode,
    };
    return dispatch("fetch", { request });
  }

  function cachedUrls() {
    return [...stores.values()].flatMap((store) => [...store.keys()]);
  }

  return { self, stores, fetchMock, dispatch, fetchEvent, cachedUrls };
}

let sw: ReturnType<typeof setup>;

beforeEach(async () => {
  sw = setup();
  await sw.dispatch("install");
  sw.fetchMock.mockClear();
});

describe("install", () => {
  it("guarda só a página offline", () => {
    expect(sw.cachedUrls()).toEqual([`${ORIGIN}/offline.html`]);
    expect(sw.self.skipWaiting).toHaveBeenCalled();
  });
});

describe("activate", () => {
  it("apaga caches de versões antigas e mantém os de outros donos", async () => {
    sw.stores.set("dv-finance-static-v0", new Map());
    sw.stores.set("outro-cache", new Map());
    const current = [...sw.stores.keys()][0];

    await sw.dispatch("activate");

    expect([...sw.stores.keys()].sort()).toEqual(
      [current, "outro-cache"].sort(),
    );
    expect(sw.self.clients.claim).toHaveBeenCalled();
  });
});

describe("fetch", () => {
  it("navegação online vai à rede e não entra no cache", async () => {
    const response = await sw.fetchEvent("/extrato", { mode: "navigate" });

    expect(await response?.text()).toBe(`rede:${ORIGIN}/extrato`);
    expect(sw.cachedUrls()).toEqual([`${ORIGIN}/offline.html`]);
  });

  it("navegação offline mostra a página offline, não dados antigos", async () => {
    await sw.fetchEvent("/extrato", { mode: "navigate" });
    sw.fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const response = await sw.fetchEvent("/extrato", { mode: "navigate" });

    expect(await response?.text()).toBe(`rede:${ORIGIN}/offline.html`);
  });

  it.each([
    ["/api/health", "GET"],
    ["/api/auth/get-session", "GET"],
    ["/api/transactions/apple-pay", "POST"],
    // Dados RSC de uma página (navegação interna) e Server Actions.
    ["/extrato?_rsc=abc123", "GET"],
    ["/", "POST"],
    ["/manifest.webmanifest", "GET"],
    ["/icon/192", "GET"],
  ])("não intercepta %s (%s)", async (path, method) => {
    const response = await sw.fetchEvent(path, { method });

    expect(response).toBeUndefined();
    expect(sw.cachedUrls()).toEqual([`${ORIGIN}/offline.html`]);
  });

  it("não intercepta outras origens", async () => {
    const response = await sw.fetchEvent(
      "https://outro.example/_next/static/a.js",
    );

    expect(response).toBeUndefined();
  });

  it("assets de /_next/static: cache primeiro", async () => {
    const path = "/_next/static/chunks/app-abc123.js";

    const first = await sw.fetchEvent(path);
    expect(await first?.text()).toBe(`rede:${ORIGIN}${path}`);
    expect(sw.cachedUrls()).toContain(`${ORIGIN}${path}`);

    sw.fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const second = await sw.fetchEvent(path);
    expect(await second?.text()).toBe(`rede:${ORIGIN}${path}`);
  });

  it("não guarda asset com erro", async () => {
    sw.fetchMock.mockResolvedValue(new Response("erro", { status: 500 }));
    const path = "/_next/static/chunks/quebrado.js";

    const response = await sw.fetchEvent(path);

    expect(response?.status).toBe(500);
    expect(sw.cachedUrls()).not.toContain(`${ORIGIN}${path}`);
  });

  it("limita a quantidade de assets guardados, sem apagar a página offline", async () => {
    for (let i = 0; i < 305; i++) {
      await sw.fetchEvent(`/_next/static/chunks/${i}.js`);
    }

    const urls = sw.cachedUrls();
    expect(urls).toContain(`${ORIGIN}/offline.html`);
    expect(urls.length).toBeLessThanOrEqual(300);
    expect(urls).toContain(`${ORIGIN}/_next/static/chunks/304.js`);
    expect(urls).not.toContain(`${ORIGIN}/_next/static/chunks/0.js`);
  });
});

describe("syncServiceWorker", () => {
  function fakeEnv({
    controller = null as unknown,
    registrations = 1,
    cacheNames = ["dv-finance-static-v1", "dv-finance-static-v0", "outro"],
  } = {}) {
    const unregister = vi.fn(async () => true);
    const serviceWorker = {
      controller,
      register: vi.fn(async () => {}),
      getRegistrations: vi.fn(async () =>
        Array.from({ length: registrations }, () => ({ unregister })),
      ),
    };
    const names = new Set(cacheNames);
    const cacheStorage = {
      keys: vi.fn(async () => [...names]),
      delete: vi.fn(async (name: string) => names.delete(name)),
    };
    return { serviceWorker, cacheStorage, unregister, names };
  }

  it("usa o mesmo prefixo de cache do public/sw.js", () => {
    expect(SW_SOURCE).toContain(`const CACHE_PREFIX = "${SW_CACHE_PREFIX}";`);
  });

  describe("em produção", () => {
    it("registra o /sw.js sem cache HTTP e não mexe em nada mais", async () => {
      const env = fakeEnv();

      const mustReload = await syncServiceWorker({
        isProduction: true,
        ...env,
      });

      expect(env.serviceWorker.register).toHaveBeenCalledWith(SW_URL, {
        scope: "/",
        updateViaCache: "none",
      });
      expect(env.unregister).not.toHaveBeenCalled();
      expect(env.cacheStorage.delete).not.toHaveBeenCalled();
      expect(mustReload).toBe(false);
    });
  });

  describe("em desenvolvimento", () => {
    it("desregistra todos os service workers e não registra o novo", async () => {
      const env = fakeEnv({ registrations: 2 });

      await syncServiceWorker({ isProduction: false, ...env });

      expect(env.unregister).toHaveBeenCalledTimes(2);
      expect(env.serviceWorker.register).not.toHaveBeenCalled();
    });

    it("apaga só os caches dv-finance-*", async () => {
      const env = fakeEnv();

      await syncServiceWorker({ isProduction: false, ...env });

      expect([...env.names]).toEqual(["outro"]);
    });

    it("pede recarga se a página ainda estava sob um SW antigo", async () => {
      const env = fakeEnv({ controller: {} });

      expect(await syncServiceWorker({ isProduction: false, ...env })).toBe(
        true,
      );
    });

    it("sem SW controlando a página, não recarrega (sem loop)", async () => {
      const env = fakeEnv({ registrations: 0 });

      expect(await syncServiceWorker({ isProduction: false, ...env })).toBe(
        false,
      );
    });

    it("funciona sem a Cache Storage API", async () => {
      const env = fakeEnv();

      await expect(
        syncServiceWorker({
          isProduction: false,
          serviceWorker: env.serviceWorker,
        }),
      ).resolves.toBe(false);
      expect(env.unregister).toHaveBeenCalled();
    });
  });
});
