"use client";

import { useSyncExternalStore } from "react";

/**
 * Área visível da tela, descontando o teclado virtual. No iOS o teclado não
 * encolhe a janela (`position: fixed; bottom: 0` fica atrás dele); só a
 * `visualViewport` sabe o espaço que sobrou. Sem a API, devolve `null`.
 */
export function useVisualViewport() {
  const height = useSyncExternalStore(subscribe, getHeight, getServerSnapshot);
  const keyboardInset = useSyncExternalStore(
    subscribe,
    getKeyboardInset,
    getServerSnapshot,
  );

  return height === null ? null : { height, keyboardInset: keyboardInset ?? 0 };
}

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};

  viewport.addEventListener("resize", onChange);
  viewport.addEventListener("scroll", onChange);
  return () => {
    viewport.removeEventListener("resize", onChange);
    viewport.removeEventListener("scroll", onChange);
  };
}

function getHeight(): number | null {
  const viewport = window.visualViewport;
  return viewport ? Math.round(viewport.height) : null;
}

/** Quanto da parte de baixo da janela está coberta (teclado ou rolagem). */
function getKeyboardInset(): number | null {
  const viewport = window.visualViewport;
  if (!viewport) return null;
  return Math.max(
    0,
    Math.round(window.innerHeight - viewport.height - viewport.offsetTop),
  );
}

function getServerSnapshot(): null {
  return null;
}
