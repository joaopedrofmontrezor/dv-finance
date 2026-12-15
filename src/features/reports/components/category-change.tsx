import { ArrowDown, ArrowUp } from "lucide-react";

import { Money } from "@/components/money";
import { cn } from "@/lib/utils";

import { type CategoryChange, formatPercent } from "../monthly";

/**
 * Variação de uma categoria sobre a base (SPEC §6): ↑ em vermelho (gastou
 * mais), ↓ em verde (gastou menos), com o valor em R$ e o %. Sem gasto na
 * base, "Novo" no lugar do %. O % continua visível com o botão de olho; o R$
 * some, como todo valor.
 */
export function CategoryChangeLabel({
  change,
  className,
}: {
  change: CategoryChange;
  className?: string;
}) {
  const { deltaCents, percent } = change;

  if (deltaCents === 0) {
    return (
      <span className={cn("text-muted-foreground", className)}>
        Sem variação
      </span>
    );
  }

  const up = deltaCents > 0;
  const Arrow = up ? ArrowUp : ArrowDown;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 whitespace-nowrap",
        up ? "text-expense" : "text-income",
        className,
      )}
    >
      <Arrow className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">{up ? "Aumento de " : "Redução de "}</span>
      <Money cents={Math.abs(deltaCents)} />
      <span>
        {percent === null ? " · Novo" : ` (${formatPercent(percent)})`}
      </span>
    </span>
  );
}
