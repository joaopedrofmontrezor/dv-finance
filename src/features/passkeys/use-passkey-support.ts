"use client";

import { useSyncExternalStore } from "react";

function subscribe() {
  // O suporte do navegador não muda com a página aberta.
  return () => {};
}

function getSnapshot() {
  return typeof window.PublicKeyCredential === "function";
}

function getServerSnapshot() {
  return false;
}

/**
 * Se o navegador tem WebAuthn. No servidor e na hidratação é `false`: o botão
 * do Face ID aparece só depois, sem diferença entre o HTML e o cliente.
 */
export function usePasskeySupport(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
