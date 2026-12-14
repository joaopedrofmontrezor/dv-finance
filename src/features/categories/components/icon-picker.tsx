"use client";

import { createElement, useId } from "react";

import { cn } from "@/lib/utils";

import { categoryColorClasses } from "../colors";
import {
  CATEGORY_ICON_LABELS,
  CATEGORY_ICON_NAMES,
  type CategoryIconName,
  CATEGORY_ICONS,
} from "../icons";

/**
 * Grade com os ícones da lista curada. O escolhido aparece na cor da
 * categoria. Rádios nativos: setas do teclado e leitor de tela funcionam.
 */
export function IconPicker({
  value,
  color,
  onChange,
  describedBy,
}: {
  value: CategoryIconName;
  /** Cor escolhida, para pintar o ícone selecionado. */
  color: string;
  onChange: (icon: CategoryIconName) => void;
  describedBy?: string;
}) {
  const name = useId();

  return (
    <div
      role="radiogroup"
      aria-label="Ícone"
      aria-describedby={describedBy}
      className="grid grid-cols-6 gap-1.5"
    >
      {CATEGORY_ICON_NAMES.map((icon) => {
        const checked = icon === value;
        return (
          <label
            key={icon}
            className={cn(
              "flex aspect-square min-h-11 cursor-pointer items-center justify-center rounded-xl transition-colors has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
              checked
                ? cn(categoryColorClasses(color), "ring-2 ring-foreground")
                : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={icon}
              checked={checked}
              aria-label={CATEGORY_ICON_LABELS[icon]}
              onChange={() => onChange(icon)}
              className="sr-only"
            />
            {createElement(CATEGORY_ICONS[icon], {
              className: "size-5",
              "aria-hidden": true,
            })}
          </label>
        );
      })}
    </div>
  );
}
