"use client";

import { createContext, use, useSyncExternalStore } from "react";

import {
  readHideValuesFromCookies,
  serializeHideValuesCookie,
} from "@/lib/hide-values";

/**
 * Estado do botão de olho.
 *
 * - **No servidor** (e na hidratação), vale o cookie da requisição, que chega
 *   como promise pelo layout: o HTML já sai com `R$ ••••`, sem piscar.
 * - **No cliente**, a fonte da verdade é o próprio `document.cookie`. Mesmo que
 *   o router do Next reaproveite um payload antigo do layout (com a promise
 *   resolvida no estado anterior), quem decide é o cookie atual.
 */
const InitialHiddenContext = createContext<Promise<boolean> | null>(null);

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return readHideValuesFromCookies(document.cookie);
}

export function setHideValues(hidden: boolean) {
  document.cookie = serializeHideValuesCookie(hidden);
  for (const listener of listeners) listener();
}

export function HideValuesProvider({
  initialHidden,
  children,
}: {
  /** Preferência lida do cookie no servidor. Não aguardar no layout: quem consome está em `<Suspense>`. */
  initialHidden: Promise<boolean>;
  children: React.ReactNode;
}) {
  return (
    <InitialHiddenContext value={initialHidden}>
      {children}
    </InitialHiddenContext>
  );
}

/** Se os valores estão ocultos. Suspende até o cookie da requisição estar disponível. */
export function useHideValues() {
  const initialHidden = use(InitialHiddenContext);
  if (!initialHidden) {
    throw new Error(
      "useHideValues precisa estar dentro de <HideValuesProvider>.",
    );
  }
  const serverHidden = use(initialHidden);

  const hidden = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => serverHidden,
  );

  return {
    hidden,
    toggle: () => setHideValues(!hidden),
  };
}
