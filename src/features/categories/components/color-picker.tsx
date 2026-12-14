"use client";

import { Check } from "lucide-react";
import { useId } from "react";

import { cn } from "@/lib/utils";

import {
  CATEGORY_COLOR_LABELS,
  CATEGORY_COLOR_NAMES,
  type CategoryColor,
  categoryColorClasses,
} from "../colors";

/**
 * Paleta do app. Cada amostra usa as mesmas classes da categoria, então
 * acompanha o tema claro/escuro. Rádios nativos, como no `IconPicker`.
 */
export function ColorPicker({
  value,
  onChange,
  describedBy,
}: {
  value: CategoryColor;
  onChange: (color: CategoryColor) => void;
  describedBy?: string;
}) {
  const name = useId();

  return (
    <div
      role="radiogroup"
      aria-label="Cor"
      aria-describedby={describedBy}
      className="grid grid-cols-7 gap-1.5"
    >
      {CATEGORY_COLOR_NAMES.map((color) => {
        const checked = color === value;
        return (
          <label
            key={color}
            className={cn(
              "flex aspect-square min-h-11 cursor-pointer items-center justify-center rounded-full transition-shadow has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
              categoryColorClasses(color),
              checked && "ring-2 ring-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={color}
              checked={checked}
              aria-label={CATEGORY_COLOR_LABELS[color]}
              onChange={() => onChange(color)}
              className="sr-only"
            />
            <span
              aria-hidden
              className="flex size-5 items-center justify-center rounded-full bg-current"
            >
              {checked ? (
                <Check className="size-3.5 text-background" strokeWidth={3} />
              ) : null}
            </span>
          </label>
        );
      })}
    </div>
  );
}
