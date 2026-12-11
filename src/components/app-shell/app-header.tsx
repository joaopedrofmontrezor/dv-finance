"use client";

import { Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { getActiveScreen, getScreenTitle } from "@/components/app-shell/nav";
import { cn } from "@/lib/utils";

export function AppHeader() {
  const pathname = usePathname();
  const isSettings = getActiveScreen(pathname) === "/ajustes";

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 pt-safe backdrop-blur supports-backdrop-filter:bg-background/80">
      <div className="flex h-14 items-center justify-between gap-2 px-safe">
        <h1 className="truncate text-lg font-semibold tracking-tight">
          {getScreenTitle(pathname)}
        </h1>

        <div className="-mr-2 flex items-center">
          {/* Espaço do botão de olho (#6). */}
          <div className="size-11" aria-hidden />

          <Link
            href="/ajustes"
            aria-label="Ajustes"
            aria-current={isSettings ? "page" : undefined}
            className={cn(
              "flex size-11 items-center justify-center rounded-full transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50",
              isSettings ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <Settings
              className="size-5"
              strokeWidth={isSettings ? 2.5 : 2}
              aria-hidden
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
