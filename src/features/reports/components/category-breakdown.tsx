import { ChevronRight, TrendingUp } from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/money";
import { CategoryAvatar } from "@/features/categories/components/category-avatar";

import { categoryStatementHref } from "../links";
import { type CategoryRow, formatShare, UNCATEGORIZED_NAME } from "../monthly";
import { CategoryChangeLabel } from "./category-change";

const rowLinkClass =
  "flex min-h-16 items-center gap-3 rounded-xl px-2 py-2 transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent";

/**
 * Lista dos gastos do mês por categoria (SPEC §6): valor, % do total e
 * variação sobre a base. As categorias que só tiveram gasto na base vêm no
 * fim, com R$ 0. Tocar numa linha abre o extrato do mês filtrado por ela.
 */
export function CategoryBreakdownList({
  rows,
  totalCents,
  monthKey,
}: {
  rows: CategoryRow[];
  totalCents: number;
  /** Dia 1 do mês na tela, para o link do extrato. */
  monthKey: string;
}) {
  return (
    <ul className="-mx-2 flex flex-col">
      {rows.map((row) => (
        <li key={row.key}>
          <Link
            href={categoryStatementHref(row.category?.id ?? null, monthKey)}
            className={rowLinkClass}
          >
            <CategoryAvatar category={row.category} />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-medium">
                  {row.category?.name ?? UNCATEGORIZED_NAME}
                </span>
                <Money
                  cents={row.totalCents}
                  className="text-sm font-semibold"
                />
              </div>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="text-muted-foreground">
                  {formatShare(row.totalCents, totalCents)} do total
                </span>
                <CategoryChangeLabel change={row.change} />
              </div>
            </div>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Destaque da categoria com o maior aumento em R$ sobre a base (SPEC §6).
 * Também abre o extrato do mês filtrado por ela.
 */
export function TopIncreaseCard({
  row,
  monthKey,
}: {
  row: CategoryRow;
  monthKey: string;
}) {
  return (
    <Link
      href={categoryStatementHref(row.category?.id ?? null, monthKey)}
      className="flex items-center gap-3 rounded-xl border border-expense/30 bg-expense/5 p-3 transition-colors outline-none hover:bg-expense/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-expense/10"
    >
      <CategoryAvatar category={row.category} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1 text-xs font-medium text-expense">
          <TrendingUp className="size-3.5 shrink-0" aria-hidden />
          Maior aumento
        </span>
        <span className="truncate text-sm font-semibold">
          {row.category?.name ?? UNCATEGORIZED_NAME}
        </span>
        <CategoryChangeLabel change={row.change} className="text-xs" />
      </div>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </Link>
  );
}
