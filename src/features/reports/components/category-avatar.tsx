import { CircleHelp } from "lucide-react";

import { categoryColorClasses } from "@/features/categories/colors";
import { CategoryIcon } from "@/features/categories/components/category-icon";
import { cn } from "@/lib/utils";

/**
 * Ícone da categoria nos relatórios; sem categoria, a etiqueta cinza de
 * "A categorizar". Decorativo: o nome aparece ao lado.
 */
export function CategoryAvatar({
  category,
}: {
  category: { icon: string; color: string } | null;
}) {
  if (category) {
    return <CategoryIcon icon={category.icon} color={category.color} />;
  }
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
