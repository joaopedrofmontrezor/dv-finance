"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/** Tema claro/escuro com classe `.dark` no `<html>`; o padrão segue o sistema. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
