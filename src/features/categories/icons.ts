import {
  Briefcase,
  Car,
  Ellipsis,
  GraduationCap,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  type LucideIcon,
  PartyPopper,
  PawPrint,
  Plane,
  Receipt,
  Repeat,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  TrendingUp,
  Undo2,
  Utensils,
} from "lucide-react";

/**
 * Ícones disponíveis para categorias, pelo nome lucide em kebab-case (é o que
 * vai para o banco). Mapa estático em vez do `DynamicIcon`: funciona em Server
 * Component, não pisca ao carregar e só empacota os ícones usados.
 */
export const CATEGORY_ICONS = {
  briefcase: Briefcase,
  car: Car,
  ellipsis: Ellipsis,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  house: House,
  landmark: Landmark,
  laptop: Laptop,
  "party-popper": PartyPopper,
  "paw-print": PawPrint,
  plane: Plane,
  receipt: Receipt,
  repeat: Repeat,
  "shopping-bag": ShoppingBag,
  "shopping-cart": ShoppingCart,
  sparkles: Sparkles,
  tag: Tag,
  "trending-up": TrendingUp,
  "undo-2": Undo2,
  utensils: Utensils,
} as const satisfies Record<string, LucideIcon>;

export type CategoryIconName = keyof typeof CATEGORY_ICONS;

/** Ícone usado quando o nome gravado não existe no mapa. */
export const FALLBACK_CATEGORY_ICON: CategoryIconName = "tag";

export function isCategoryIconName(value: string): value is CategoryIconName {
  return Object.hasOwn(CATEGORY_ICONS, value);
}

/** Componente do ícone; nome desconhecido cai na etiqueta (`tag`). */
export function getCategoryIcon(name: string): LucideIcon {
  return CATEGORY_ICONS[
    isCategoryIconName(name) ? name : FALLBACK_CATEGORY_ICON
  ];
}
