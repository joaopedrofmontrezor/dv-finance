"use client";

import { CategoryIcon } from "@/features/categories/components/category-icon";
import type { CategoryOption } from "@/features/categories/queries";
import { cn } from "@/lib/utils";

/**
 * Grade de categorias do formulário. Tocar na escolhida de novo desmarca: o
 * lançamento fica em "A categorizar".
 */
export function CategoryPicker({
  categories,
  value,
  onChange,
  invalid,
  describedBy,
}: {
  categories: CategoryOption[];
  value: string | null;
  onChange: (categoryId: string | null) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  if (categories.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma categoria deste tipo. O lançamento vai para &ldquo;A
        categorizar&rdquo;.
      </p>
    );
  }

  return (
    <ul
      aria-label="Categoria"
      aria-describedby={describedBy}
      className={cn(
        "grid grid-cols-4 gap-x-1 gap-y-2 rounded-xl",
        invalid && "ring-1 ring-destructive",
      )}
    >
      {categories.map((category) => {
        const selected = category.id === value;
        return (
          <li key={category.id} className="flex">
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(selected ? null : category.id)}
              className={cn(
                "flex min-h-11 flex-1 flex-col items-center gap-1 rounded-xl px-0.5 py-1.5 text-center transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                selected
                  ? "bg-accent ring-2 ring-foreground"
                  : "hover:bg-accent/60",
              )}
            >
              <CategoryIcon
                icon={category.icon}
                color={category.color}
                className="size-10"
              />
              <span
                className={cn(
                  "line-clamp-2 text-[0.6875rem] leading-tight",
                  selected ? "font-semibold" : "text-muted-foreground",
                )}
              >
                {category.name}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
