"use client";

import type { ErrorInfo } from "next/error";

import { ErrorScreen } from "@/components/error-screen";

/**
 * Erro numa tela do app: aparece no lugar do conteúdo, com o cabeçalho e a
 * barra inferior. Erros do próprio layout de `(app)` (ex.: a sessão no banco)
 * não passam por aqui e ficam com o `src/app/error.tsx`.
 */
export default function AppError({ error, retry }: ErrorInfo) {
  return (
    <>
      <title>Algo deu errado · DV Finance</title>
      <ErrorScreen error={error} retry={retry} />
    </>
  );
}
