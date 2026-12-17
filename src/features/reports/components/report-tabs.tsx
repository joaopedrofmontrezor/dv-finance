"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";

import { type ReportTabLink, reportTabLinks } from "../tabs";

const NO_PARAMS = new URLSearchParams();

/**
 * Abas de Relatórios: Calendário, Entradas x Saídas e Mensal. São links (cada
 * aba tem a sua rota), com o visual do `SegmentedControl`. As outras abas
 * abrem no mês escolhido na aba atual.
 *
 * `useSearchParams` fica dentro de um `Suspense`: até a URL estar disponível,
 * as abas aparecem iguais, com os links sem o mês.
 */
export function ReportTabs() {
  return (
    <Suspense fallback={<TabsWithoutParams />}>
      <TabsWithParams />
    </Suspense>
  );
}

function TabsWithParams() {
  return <TabList links={reportTabLinks(usePathname(), useSearchParams())} />;
}

function TabsWithoutParams() {
  return <TabList links={reportTabLinks(usePathname(), NO_PARAMS)} />;
}

function TabList({ links }: { links: ReportTabLink[] }) {
  return (
    <nav aria-label="Relatórios">
      <ul className="grid auto-cols-fr grid-flow-col rounded-lg bg-muted p-1">
        {links.map((tab) => (
          <li key={tab.label} className="flex">
            <Link
              href={tab.href}
              aria-current={tab.isActive ? "page" : undefined}
              className={cn(
                "flex min-h-10 flex-1 items-center justify-center rounded-md px-1.5 text-center text-sm leading-tight font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                tab.isActive
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
