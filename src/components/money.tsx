"use client";

import { useHideValues } from "@/components/hide-values-provider";
import {
  formatBRL,
  formatCompactAmount,
  HIDDEN_MONEY,
  HIDDEN_MONEY_COMPACT,
} from "@/lib/money";
import { cn } from "@/lib/utils";

const TYPE_CLASS = {
  income: "text-income",
  expense: "text-expense",
} as const;

/**
 * Único jeito de exibir dinheiro (SPEC §3.1). Componente de cliente de
 * propósito: a decisão de ocultar sai do contexto no navegador, então um
 * payload em cache do router nunca traz o valor "congelado" no estado antigo.
 * Por isso não existe prop para ocultar.
 */
export function Money({
  cents,
  type,
  compact = false,
  className,
}: {
  cents: number;
  /** Pinta de verde (entrada) ou vermelho (saída). Sem `type`, herda a cor. */
  type?: keyof typeof TYPE_CLASS;
  /**
   * Formato curto e sem `R$` ("85", "1,2 mil"), para espaços pequenos. Quem
   * usa dá o valor completo ao leitor de tela (ex.: `aria-label` do botão).
   */
  compact?: boolean;
  className?: string;
}) {
  const { hidden } = useHideValues();
  const hiddenText = compact ? HIDDEN_MONEY_COMPACT : HIDDEN_MONEY;

  return (
    <span
      data-slot="money"
      className={cn(
        "whitespace-nowrap tabular-nums",
        type && TYPE_CLASS[type],
        className,
      )}
    >
      {hidden ? (
        <>
          <span aria-hidden>{hiddenText}</span>
          <span className="sr-only">Valor oculto</span>
        </>
      ) : compact ? (
        formatCompactAmount(cents)
      ) : (
        formatBRL(cents)
      )}
    </span>
  );
}
