"use client";

import type { ErrorInfo } from "next/error";

import { ErrorScreen } from "@/components/error-screen";

/**
 * Erro num layout abaixo do raiz, como o de `(app)` (ex.: o banco fora do ar
 * ao validar a sessão), ou no login. Fica dentro do layout raiz, com tema e
 * estilos, mas sem o shell. Erros nas telas do app ficam com o
 * `src/app/(app)/error.tsx`; no layout raiz, com o `global-error.tsx`.
 */
export default function RootError({ error, retry }: ErrorInfo) {
  return (
    <>
      <title>Algo deu errado · DV Finance</title>
      <ErrorScreen error={error} retry={retry} standalone />
    </>
  );
}
