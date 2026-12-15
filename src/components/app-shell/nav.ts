/** Telas do app autenticado, com o título que aparece no cabeçalho. */
export const SCREENS = [
  { href: "/", title: "Início" },
  { href: "/extrato", title: "Extrato" },
  // Fora da barra inferior: chega-se pelo contador da Início.
  { href: "/a-categorizar", title: "A categorizar" },
  { href: "/relatorios", title: "Relatórios" },
  { href: "/metas", title: "Metas" },
  { href: "/ajustes", title: "Ajustes" },
] as const;

export type ScreenHref = (typeof SCREENS)[number]["href"];

export const APP_NAME = "DV Finance";

/**
 * Tela a que o caminho pertence: a própria rota ou qualquer subrota dela
 * (`/extrato/123` → `/extrato`). A raiz só casa com `/`.
 */
export function getActiveScreen(pathname: string): ScreenHref | null {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;

  const screen = SCREENS.find(({ href }) =>
    href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`),
  );
  return screen?.href ?? null;
}

/** Título do cabeçalho; fora das telas conhecidas, o nome do app. */
export function getScreenTitle(pathname: string): string {
  const href = getActiveScreen(pathname);
  return SCREENS.find((screen) => screen.href === href)?.title ?? APP_NAME;
}
