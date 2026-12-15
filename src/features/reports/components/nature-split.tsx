import { Money } from "@/components/money";

import { formatShare, type NatureSplit as Split } from "../monthly";

/**
 * Divisão das saídas do mês entre fixos e variáveis (SPEC §3.3, §6), com uma
 * barra empilhada. Vai dentro do card de resumo; sem saídas, não aparece.
 */
export function NatureSplit({ split }: { split: Split }) {
  const totalCents = split.fixedCents + split.variableCents;
  if (totalCents <= 0) return null;

  const fixedWidth = (split.fixedCents * 100) / totalCents;

  return (
    <div className="flex flex-col gap-2 border-t pt-3">
      <div
        aria-hidden
        className="flex h-2 overflow-hidden rounded-full bg-expense/30"
      >
        <div
          className="h-full bg-expense"
          style={{ width: `${fixedWidth}%` }}
        />
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <NatureItem
          label="Fixos"
          swatch="bg-expense"
          cents={split.fixedCents}
          share={formatShare(split.fixedCents, totalCents)}
        />
        <NatureItem
          label="Variáveis"
          swatch="bg-expense/30"
          cents={split.variableCents}
          share={formatShare(split.variableCents, totalCents)}
        />
      </dl>
    </div>
  );
}

function NatureItem({
  label,
  swatch,
  cents,
  share,
}: {
  label: string;
  swatch: string;
  cents: number;
  share: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span
          aria-hidden
          className={`size-2.5 shrink-0 rounded-xs ${swatch}`}
        />
        {label}
      </dt>
      <dd className="flex items-baseline gap-1.5 truncate">
        <Money cents={cents} className="text-sm font-semibold" />
        <span className="text-xs text-muted-foreground">{share}</span>
      </dd>
    </div>
  );
}
