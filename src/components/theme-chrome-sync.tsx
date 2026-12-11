"use client";

import { useTheme } from "next-themes";
import { useEffect } from "react";

import { applyThemeChrome, THEME_COLORS } from "@/lib/theme-chrome";

/**
 * Mantém a `theme-color` e a barra de status do iOS iguais ao tema da tela
 * quando ele muda (em Ajustes ou no sistema). A primeira pintura fica por
 * conta do script inline do layout raiz.
 */
export function ThemeChromeSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (resolvedTheme) applyThemeChrome(THEME_COLORS, resolvedTheme);
  }, [resolvedTheme]);

  return null;
}
