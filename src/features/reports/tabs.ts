import { isValidDateKey } from "@/lib/dates";

import { CALENDAR_PATH, calendarHref } from "./calendar";
import { CASH_FLOW_PATH, cashFlowHref } from "./cash-flow";
import { MONTHLY_REPORT_PATH, monthlyReportHref } from "./monthly";

/** Abas de Relatórios (SPEC §6). O Calendário é a aba padrão, em `/relatorios`. */
export const REPORT_TABS = [
  { href: CALENDAR_PATH, label: "Calendário" },
  { href: CASH_FLOW_PATH, label: "Entradas x Saídas" },
  { href: MONTHLY_REPORT_PATH, label: "Mensal" },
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

/** O que as abas leem da URL; `URLSearchParams` serve. */
export type ReportSearchParams = Pick<URLSearchParams, "get" | "toString">;

const MONTH_PARAM = /^\d{4}-\d{2}$/;

function validMonth(value: string | null): string | null {
  return value && MONTH_PARAM.test(value) && isValidDateKey(`${value}-01`)
    ? `${value}-01`
    : null;
}

/**
 * Mês escolhido na aba aberta (`yyyy-mm-01`), para levar às outras abas:
 * `?mes=` no Calendário, no Mensal e no diário do Entradas x Saídas; `?ate=`
 * (o último mês da janela) no mensal dele. Ausente ou inválido, `null`.
 */
export function selectedReportMonth(
  active: ReportTabHref | null,
  params: ReportSearchParams,
): string | null {
  if (active === CASH_FLOW_PATH && params.get("modo") !== "diario") {
    return validMonth(params.get("ate"));
  }
  return active ? validMonth(params.get("mes")) : null;
}

/**
 * Endereço de uma aba aberta num mês. O Entradas x Saídas abre no modo diário
 * daquele mês. Sem mês, a aba abre no padrão dela (o mês atual; no Entradas x
 * Saídas, os 6 meses até o atual).
 */
export function reportTabHref(
  tab: ReportTabHref,
  month: string | null,
): string {
  if (!month) return tab;
  switch (tab) {
    case CALENDAR_PATH:
      return calendarHref(month);
    case CASH_FLOW_PATH:
      return cashFlowHref({ mode: "daily", monthKey: month });
    case MONTHLY_REPORT_PATH:
      return monthlyReportHref(month);
  }
}

export type ReportTabLink = {
  href: string;
  label: string;
  isActive: boolean;
};

/**
 * Links das abas: as outras abas abrem no mês escolhido na aba atual (SPEC §6;
 * ver #61), e a aba atual aponta para a própria URL, sem perder o estado.
 */
export function reportTabLinks(
  pathname: string,
  params: ReportSearchParams,
): ReportTabLink[] {
  const active = getActiveReportTab(pathname);
  const month = selectedReportMonth(active, params);
  const search = params.toString();

  return REPORT_TABS.map((tab) => {
    const isActive = tab.href === active;
    return {
      href: isActive
        ? `${tab.href}${search ? `?${search}` : ""}`
        : reportTabHref(tab.href, month),
      label: tab.label,
      isActive,
    };
  });
}
