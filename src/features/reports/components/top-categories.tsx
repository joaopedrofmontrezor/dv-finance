import { ChevronRight, CircleHelp } from "lucide-react";
import Link from "next/link";

import { Money } from "@/components/money";
import { categoryColorClasses } from "@/features/categories/colors";
import { CategoryIcon } from "@/features/categories/components/category-icon";
import { getPeriodRange, todayKey } from "@/lib/dates";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

import { barWidthPercent } from "../bars";
import { categoryStatementHref } from "../links";
import { listTopExpenseCategories } from "../queries";

/**
 * Top 5 categorias de gasto do mês atual (SPEC §6), em barras horizontais
 * proporcionais à maior. As saídas sem categoria entram como "A categorizar".
 * O botão de olho esconde os valores; as barras continuam. Tocar numa linha
 * abre o extrato do mês filtrado pela categoria.
 */
export async function TopCategories() {
  const user = await requireUser();
  const now = new Date();
  const rows = await listTopExpenseCategories(
    user.id,
    getPeriodRange("month", todayKey(now)),
  );

  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
        Nenhum gasto neste mês.
      </p>
    );
  }

  const max = rows[0].totalCents;

  return (
    <ul className="-mx-2 flex flex-col">
      {rows.map(({ category, totalCents }) => {
        const color = category?.color ?? "gray";
        return (
          <li key={category?.id ?? "uncategorized"}>
            <Link
              href={categoryStatementHref(category?.id ?? null, now)}
              className="flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent"
            >
              {category ? (
                <CategoryIcon icon={category.icon} color={category.color} />
              ) : (
                <span
                  aria-hidden
                  className={cn(
                    "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
                    categoryColorClasses("gray"),
                  )}
                >
                  <CircleHelp className="size-1/2" />
                </span>
              )}

              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-medium">
                    {category?.name ?? "A categorizar"}
                  </span>
                  <Money cents={totalCents} className="text-sm font-semibold" />
                </div>
                {/* A trilha usa o fundo claro da cor; o preenchimento, a cor do texto. */}
                <div
                  aria-hidden
                  className={cn(
                    "h-1.5 overflow-hidden rounded-full",
                    categoryColorClasses(color),
                  )}
                >
                  <div
                    className="h-full rounded-full bg-current"
                    style={{ width: `${barWidthPercent(totalCents, max)}%` }}
                  />
                </div>
              </div>

              <ChevronRight
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
