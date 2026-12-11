"use client";

import { useSyncExternalStore } from "react";

import type { ViewportMetrics } from "./keyboard-frame";

/**
 * Métricas da área visível da tela. No iOS o teclado não encolhe a layout
 * viewport (`position: fixed` fica atrás dele) e pode deslocar a área visível
 * para baixo (`offsetTop`); só a `visualViewport` sabe onde ela está. Sem a
 * API (ou no servidor), devolve `null`.
 */
export function useVisualViewport(): ViewportMetrics | null {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => null);
  return snapshot === null ? null : parseSnapshot(snapshot);
}

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};

  viewport.addEventListener("resize", onChange);
  viewport.addEventListener("scroll", onChange);
  window.addEventListener("resize", onChange);
  return () => {
    viewport.removeEventListener("resize", onChange);
    viewport.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

/** Snapshot primitivo (string) para o `useSyncExternalStore` comparar por valor. */
function getSnapshot(): string | null {
  const viewport = window.visualViewport;
  if (!viewport) return null;
  return [
    document.documentElement.clientHeight,
    Math.round(viewport.height),
    Math.round(viewport.offsetTop),
  ].join(",");
}

function parseSnapshot(snapshot: string): ViewportMetrics {
  const [layoutHeight, viewportHeight, offsetTop] = snapshot
    .split(",")
    .map(Number);
  return { layoutHeight, viewportHeight, offsetTop };
}
