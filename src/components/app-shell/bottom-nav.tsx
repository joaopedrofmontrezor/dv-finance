"use client";

import {
  ChartColumn,
  House,
  ReceiptText,
  Target,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { getActiveScreen, type ScreenHref } from "@/components/app-shell/nav";
import { NewTransactionButton } from "@/components/app-shell/new-transaction-button";
import { cn } from "@/lib/utils";

type Tab = { href: ScreenHref; label: string; icon: LucideIcon };

const LEFT_TABS: Tab[] = [
  { href: "/", label: "Início", icon: House },
  { href: "/extrato", label: "Extrato", icon: ReceiptText },
];

const RIGHT_TABS: Tab[] = [
  { href: "/relatorios", label: "Relatórios", icon: ChartColumn },
  { href: "/metas", label: "Metas", icon: Target },
];

export function BottomNav() {
  const active = getActiveScreen(usePathname());

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t bg-background/95 pb-safe backdrop-blur supports-backdrop-filter:bg-background/80 md:border-x"
    >
      <ul className="grid h-(--bottom-nav-height) grid-cols-5 px-safe">
        {LEFT_TABS.map((tab) => (
          <NavTab key={tab.href} tab={tab} isActive={active === tab.href} />
        ))}
        <li className="flex items-center justify-center">
          <NewTransactionButton />
        </li>
        {RIGHT_TABS.map((tab) => (
          <NavTab key={tab.href} tab={tab} isActive={active === tab.href} />
        ))}
      </ul>
    </nav>
  );
}

function NavTab({ tab, isActive }: { tab: Tab; isActive: boolean }) {
  const Icon = tab.icon;

  return (
    <li className="flex">
      <Link
        href={tab.href}
        aria-current={isActive ? "page" : undefined}
        className={cn(
          "flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-lg text-[0.6875rem] leading-none font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          isActive
            ? "text-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
      >
        <Icon
          className="size-6"
          strokeWidth={isActive ? 2.5 : 1.75}
          aria-hidden
        />
        {tab.label}
      </Link>
    </li>
  );
}
