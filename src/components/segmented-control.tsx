"use client";

import { useId } from "react";

import { cn } from "@/lib/utils";

type Option<T extends string> = {
  value: T;
  label: string;
  /** Nome para leitores de tela, quando o rótulo visível é curto demais. */
  ariaLabel?: string;
  /** Classes do item selecionado (ex.: cor de entrada/saída). */
  activeClassName?: string;
};

/**
 * Escolha única entre poucas opções, em "pílulas" lado a lado. Usa rádios
 * nativos: setas do teclado e leitor de tela funcionam sem código extra.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: {
  /** Nome do grupo para leitores de tela. */
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        "grid auto-cols-fr grid-flow-col rounded-lg bg-muted p-1",
        className,
      )}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <label
            key={option.value}
            className={cn(
              "flex min-h-10 cursor-pointer items-center justify-center rounded-md px-3 text-sm font-medium transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
              checked
                ? cn("bg-background shadow-sm", option.activeClassName)
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={checked}
              aria-label={option.ariaLabel}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}
