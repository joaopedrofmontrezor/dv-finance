"use client";

import type { ErrorInfo } from "next/error";

import { ErrorScreen } from "@/components/error-screen";
import { ThemeProvider } from "@/components/theme-provider";

import "./globals.css";

/**
 * Último recurso: erro no layout raiz. Substitui o layout inteiro, então traz
 * o próprio `<html>`, os estilos e o tema (o next-themes aplica a classe do
 * tema escolhido em Ajustes). Sem `metadata` aqui: o título vai no `<title>`.
 */
export default function GlobalError({ error, retry }: ErrorInfo) {
  return (
    // O next-themes troca a classe do <html> antes da hidratação.
    <html lang="pt-BR" suppressHydrationWarning className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <title>Algo deu errado · DV Finance</title>
        <ThemeProvider>
          <ErrorScreen error={error} retry={retry} standalone />
        </ThemeProvider>
      </body>
    </html>
  );
}
