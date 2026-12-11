/**
 * Cores da "moldura" do navegador (barra do Safari, barra de status do app
 * instalado) para cada tema. Mesmas cores do `--background` em `globals.css`.
 */
export const THEME_COLORS = {
  light: "#ffffff",
  dark: "#0a0a0a",
} as const;

export type ThemeColors = { light: string; dark: string };

/** Chave do `localStorage` onde o next-themes guarda o tema escolhido. */
export const THEME_STORAGE_KEY = "theme";

/**
 * Faz a `theme-color` e a `apple-mobile-web-app-status-bar-style` seguirem o
 * tema escolhido em Ajustes, e não só o do sistema.
 *
 * `theme` é o valor do next-themes: `"light"`, `"dark"`, `"system"` ou nada
 * (nesses dois últimos casos, vale o tema do sistema).
 *
 * As duas metas são criadas aqui, fora da árvore do React (marcadas com
 * `data-theme-chrome`), e o layout não as renderiza: o React casa as `<meta>`
 * do `<head>` pelo `content` na hidratação, e alterar uma meta dele a
 * duplicaria.
 *
 * Atenção: a função é serializada (`toString()`) no script inline do layout
 * raiz, que roda antes da primeira pintura. Ela não pode usar nada de fora do
 * próprio corpo.
 */
export function applyThemeChrome(
  colors: ThemeColors,
  theme: string | null | undefined,
): void {
  const isDark =
    theme === "dark" ||
    (theme !== "light" &&
      typeof matchMedia === "function" &&
      matchMedia("(prefers-color-scheme: dark)").matches);

  function setMeta(name: string, content: string) {
    let meta = document.head.querySelector(
      'meta[name="' + name + '"][data-theme-chrome]',
    );
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", name);
      meta.setAttribute("data-theme-chrome", "");
      // Primeiro no <head>: vale a primeira `theme-color` que combinar.
      document.head.prepend(meta);
    }
    meta.setAttribute("content", content);
  }

  setMeta("theme-color", isDark ? colors.dark : colors.light);
  // O iOS lê esta meta ao abrir o app instalado: a troca vale na próxima abertura.
  setMeta(
    "apple-mobile-web-app-status-bar-style",
    isDark ? "black" : "default",
  );
}

/** Script inline do layout raiz: aplica o tema salvo antes da primeira pintura. */
export function getThemeChromeScript(): string {
  const readTheme = `var t;try{t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}`;
  return `(function(){${readTheme}try{(${applyThemeChrome.toString()})(${JSON.stringify(THEME_COLORS)},t)}catch(e){}})()`;
}
