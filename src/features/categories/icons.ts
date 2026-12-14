import {
  Baby,
  Bike,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Coffee,
  Droplet,
  Dumbbell,
  Ellipsis,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Landmark,
  Laptop,
  type LucideIcon,
  Music,
  PartyPopper,
  PawPrint,
  PiggyBank,
  Pill,
  Pizza,
  Plane,
  Receipt,
  Repeat,
  Scissors,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  TrendingUp,
  Undo2,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
} from "lucide-react";

/**
 * Ícones disponíveis para categorias, pelo nome lucide em kebab-case (é o que
 * vai para o banco). Mapa estático em vez do `DynamicIcon`: funciona em Server
 * Component, não pisca ao carregar e só empacota os ícones usados.
 *
 * A ordem é a da grade de escolha: agrupada por assunto.
 */
export const CATEGORY_ICONS = {
  // Comida e mercado
  utensils: Utensils,
  coffee: Coffee,
  pizza: Pizza,
  "shopping-cart": ShoppingCart,
  // Transporte e viagem
  car: Car,
  fuel: Fuel,
  bus: Bus,
  bike: Bike,
  plane: Plane,
  // Casa e contas
  house: House,
  receipt: Receipt,
  zap: Zap,
  droplet: Droplet,
  wifi: Wifi,
  smartphone: Smartphone,
  wrench: Wrench,
  // Saúde e cuidados
  "heart-pulse": HeartPulse,
  pill: Pill,
  dumbbell: Dumbbell,
  sparkles: Sparkles,
  scissors: Scissors,
  // Lazer e assinaturas
  "party-popper": PartyPopper,
  film: Film,
  music: Music,
  "gamepad-2": Gamepad2,
  repeat: Repeat,
  // Compras e família
  "shopping-bag": ShoppingBag,
  shirt: Shirt,
  gift: Gift,
  baby: Baby,
  "paw-print": PawPrint,
  // Estudo e trabalho
  "graduation-cap": GraduationCap,
  "book-open": BookOpen,
  briefcase: Briefcase,
  laptop: Laptop,
  // Dinheiro
  "trending-up": TrendingUp,
  "piggy-bank": PiggyBank,
  wallet: Wallet,
  "hand-coins": HandCoins,
  landmark: Landmark,
  "undo-2": Undo2,
  // Genéricos
  tag: Tag,
  ellipsis: Ellipsis,
} as const satisfies Record<string, LucideIcon>;

export type CategoryIconName = keyof typeof CATEGORY_ICONS;

/** Nomes na ordem da grade de escolha. */
export const CATEGORY_ICON_NAMES = Object.keys(
  CATEGORY_ICONS,
) as CategoryIconName[];

/** Nome de cada ícone para leitores de tela, na grade de escolha. */
export const CATEGORY_ICON_LABELS: Record<CategoryIconName, string> = {
  utensils: "Talheres",
  coffee: "Café",
  pizza: "Pizza",
  "shopping-cart": "Carrinho de compras",
  car: "Carro",
  fuel: "Combustível",
  bus: "Ônibus",
  bike: "Bicicleta",
  plane: "Avião",
  house: "Casa",
  receipt: "Recibo",
  zap: "Energia",
  droplet: "Água",
  wifi: "Internet",
  smartphone: "Celular",
  wrench: "Ferramenta",
  "heart-pulse": "Saúde",
  pill: "Remédio",
  dumbbell: "Academia",
  sparkles: "Brilho",
  scissors: "Tesoura",
  "party-popper": "Festa",
  film: "Filme",
  music: "Música",
  "gamepad-2": "Videogame",
  repeat: "Repetir",
  "shopping-bag": "Sacola de compras",
  shirt: "Roupa",
  gift: "Presente",
  baby: "Bebê",
  "paw-print": "Pata",
  "graduation-cap": "Formatura",
  "book-open": "Livro",
  briefcase: "Maleta",
  laptop: "Notebook",
  "trending-up": "Gráfico em alta",
  "piggy-bank": "Cofrinho",
  wallet: "Carteira",
  "hand-coins": "Mão com moedas",
  landmark: "Banco",
  "undo-2": "Devolução",
  tag: "Etiqueta",
  ellipsis: "Reticências",
};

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
