"use client";

import { Eye, EyeOff } from "lucide-react";

import { useHideValues } from "@/components/hide-values-provider";

/** Botão de olho do cabeçalho: esconde ou mostra todos os valores. */
export function HideValuesButton() {
  const { hidden, toggle } = useHideValues();
  const Icon = hidden ? EyeOff : Eye;

  return (
    <button
      type="button"
      onClick={toggle}
      // Botão de alternância: o rótulo é fixo e o estado vai no `aria-pressed`.
      aria-label="Esconder valores"
      aria-pressed={hidden}
      className="flex size-11 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
