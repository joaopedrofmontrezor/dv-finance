import type { CategoryType } from "@/lib/db/schema/categories";

import type { CategoryColor } from "./colors";
import type { CategoryIconName } from "./icons";

export type DefaultCategory = {
  key: string;
  name: string;
  type: CategoryType;
  icon: CategoryIconName;
  color: CategoryColor;
};

/**
 * Categorias criadas para cada usuário (SPEC §7). O `key` é estável: as regras
 * de categorização (SPEC §5.5) apontam para ele, mesmo se o usuário renomear.
 * Mudar um `key` aqui exige migração dos dados.
 */
export const DEFAULT_CATEGORIES = [
  // Saídas
  {
    key: "food",
    name: "Alimentação",
    type: "expense",
    icon: "utensils",
    color: "orange",
  },
  {
    key: "groceries",
    name: "Mercado",
    type: "expense",
    icon: "shopping-cart",
    color: "lime",
  },
  {
    key: "transport",
    name: "Transporte",
    type: "expense",
    icon: "car",
    color: "sky",
  },
  {
    key: "housing",
    name: "Moradia",
    type: "expense",
    icon: "house",
    color: "amber",
  },
  {
    key: "bills",
    name: "Contas",
    type: "expense",
    icon: "receipt",
    color: "yellow",
  },
  {
    key: "health",
    name: "Saúde",
    type: "expense",
    icon: "heart-pulse",
    color: "rose",
  },
  {
    key: "subscriptions",
    name: "Assinaturas",
    type: "expense",
    icon: "repeat",
    color: "violet",
  },
  {
    key: "leisure",
    name: "Lazer",
    type: "expense",
    icon: "party-popper",
    color: "fuchsia",
  },
  {
    key: "shopping",
    name: "Compras",
    type: "expense",
    icon: "shopping-bag",
    color: "pink",
  },
  {
    key: "education",
    name: "Educação",
    type: "expense",
    icon: "graduation-cap",
    color: "indigo",
  },
  {
    key: "personal_care",
    name: "Cuidados pessoais",
    type: "expense",
    icon: "sparkles",
    color: "purple",
  },
  {
    key: "pets",
    name: "Pets",
    type: "expense",
    icon: "paw-print",
    color: "teal",
  },
  {
    key: "travel",
    name: "Viagem",
    type: "expense",
    icon: "plane",
    color: "cyan",
  },
  {
    key: "taxes",
    name: "Impostos e taxas",
    type: "expense",
    icon: "landmark",
    color: "stone",
  },
  {
    key: "other_expense",
    name: "Outros",
    type: "expense",
    icon: "ellipsis",
    color: "gray",
  },
  // Entradas
  {
    key: "salary",
    name: "Salário",
    type: "income",
    icon: "briefcase",
    color: "emerald",
  },
  {
    key: "freelance",
    name: "Freelance",
    type: "income",
    icon: "laptop",
    color: "blue",
  },
  {
    key: "investments",
    name: "Rendimentos",
    type: "income",
    icon: "trending-up",
    color: "green",
  },
  {
    key: "refund",
    name: "Reembolso",
    type: "income",
    icon: "undo-2",
    color: "cyan",
  },
  {
    key: "other_income",
    name: "Outros",
    type: "income",
    icon: "ellipsis",
    color: "gray",
  },
] as const satisfies readonly DefaultCategory[];

export type DefaultCategoryKey = (typeof DEFAULT_CATEGORIES)[number]["key"];

/** Categorias "Outros", que ficam no fim das listas (mesmo se renomeadas). */
export const OTHER_CATEGORY_KEYS: readonly DefaultCategoryKey[] = [
  "other_expense",
  "other_income",
];
