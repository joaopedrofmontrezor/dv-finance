import { CALENDAR_PATH } from "./calendar";

/** Abas de Relatórios (SPEC §6). O Calendário é a aba padrão, em `/relatorios`. */
export const REPORT_TABS = [
  { href: CALENDAR_PATH, label: "Calendário" },
  { href: "/relatorios/entradas-saidas", label: "Entradas x Saídas" },
  { href: "/relatorios/mensal", label: "Mensal" },
] as const;

export type ReportTabHref = (typeof REPORT_TABS)[number]["href"];

/** Aba do caminho (a barra no fim é ignorada); fora delas, `null`. */
export function getActiveReportTab(pathname: string): ReportTabHref | null {
  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  return REPORT_TABS.find((tab) => tab.href === path)?.href ?? null;
}
