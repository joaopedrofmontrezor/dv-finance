import { createElement } from "react";

import { cn } from "@/lib/utils";

import { categoryColorClasses } from "../colors";
import { getCategoryIcon } from "../icons";

/**
 * Ícone da categoria num quadrado com fundo na cor dela. Decorativo: o nome da
 * categoria deve aparecer ao lado. Funciona em Server e Client Components.
 * Ícone ou cor desconhecidos caem na etiqueta cinza.
 */
export function CategoryIcon({
  icon,
  color,
  className,
}: {
  /** Nome lucide gravado na categoria (ex.: `shopping-cart`). */
  icon: string;
  /** Token da paleta gravado na categoria (ex.: `orange`). */
  color: string;
  /** Tamanho e forma; o padrão é 36 px. O ícone ocupa metade do quadrado. */
  className?: string;
}) {
  return (
    <span
      data-slot="category-icon"
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
        categoryColorClasses(color),
        className,
      )}
    >
      {createElement(getCategoryIcon(icon), { className: "size-1/2" })}
    </span>
  );
}
