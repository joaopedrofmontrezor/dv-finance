import { CircleHelp } from "lucide-react";

import { cn } from "@/lib/utils";

import { categoryColorClasses } from "../colors";

/**
 * Etiqueta cinza de "A categorizar", no mesmo formato do `CategoryIcon`.
 * Decorativa: o texto aparece ao lado. Funciona em Server e Client Components.
 */
export function UncategorizedIcon() {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
        categoryColorClasses("gray"),
      )}
    >
      <CircleHelp className="size-1/2" />
    </span>
  );
}
