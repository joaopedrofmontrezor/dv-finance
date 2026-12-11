"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { cn } from "@/lib/utils";

const OPTIONS: { value: string; label: string; icon: LucideIcon }[] = [
  { value: "system", label: "Sistema", icon: Monitor },
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
];

const subscribe = () => () => {};

/** `false` no servidor e na hidratação; `true` depois, no cliente. */
function useIsClient() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export function ThemeSelector() {
  const { theme, setTheme } = useTheme();
  // O tema escolhido só existe no cliente (localStorage do next-themes):
  // antes de hidratar, nenhuma opção aparece marcada.
  const current = useIsClient() ? (theme ?? "system") : null;

  return (
    <fieldset className="grid grid-cols-3 gap-2">
      <legend className="sr-only">Tema</legend>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <label
          key={value}
          className={cn(
            "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm font-medium transition-colors",
            "hover:bg-accent has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
          )}
        >
          <input
            type="radio"
            name="theme"
            value={value}
            checked={current === value}
            onChange={() => setTheme(value)}
            className="sr-only"
          />
          <Icon className="size-4" aria-hidden />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
