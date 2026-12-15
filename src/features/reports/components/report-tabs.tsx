"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

import { getActiveReportTab, REPORT_TABS } from "../tabs";

/**
 * Abas de Relatórios: Calendário, Entradas x Saídas e Mensal. São links (cada
 * aba tem a sua rota), com o visual do `SegmentedControl`.
 */
export function ReportTabs() {
  const active = getActiveReportTab(usePathname());

  return (
    <nav aria-label="Relatórios">
      <ul className="grid auto-cols-fr grid-flow-col rounded-lg bg-muted p-1">
        {REPORT_TABS.map((tab) => {
          const isActive = tab.href === active;
          return (
            <li key={tab.href} className="flex">
              <Link
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-10 flex-1 items-center justify-center rounded-md px-1.5 text-center text-sm leading-tight font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  isActive
                    ? "bg-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
