import { ChevronRight, CircleHelp } from "lucide-react";
import Link from "next/link";

import { categoryColorClasses } from "@/features/categories/colors";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

import { countUncategorized } from "../queries";

/**
 * Contador "A categorizar" da Início (SPEC §6). Leva à caixa
 * `/a-categorizar`; some quando não há nada a categorizar.
 */
export async function UncategorizedCard() {
  const user = await requireUser();
  const total = await countUncategorized(user.id);
  if (total === 0) return null;

  return (
    <Link
      href="/a-categorizar"
      className="flex min-h-14 items-center gap-3 rounded-xl border p-3 transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent"
    >
      <span
        aria-hidden
        className={cn(
          "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
          categoryColorClasses("gray"),
        )}
      >
        <CircleHelp className="size-1/2" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium">
          {total === 1
            ? "1 lançamento a categorizar"
            : `${total} lançamentos a categorizar`}
        </span>
        <span className="text-xs text-muted-foreground">
          Toque para escolher as categorias
        </span>
      </span>
      <ChevronRight
        className="size-5 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </Link>
  );
}
