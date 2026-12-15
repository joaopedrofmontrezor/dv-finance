/**
 * Paleta das categorias. O banco guarda o **token** (ex.: `orange`), não um
 * código de cor: assim a cor acompanha o tema claro/escuro e pode ser ajustada
 * aqui sem migração.
 *
 * As classes ficam escritas por extenso para o Tailwind encontrá-las no código.
 */
export const CATEGORY_COLORS = {
  red: "bg-red-500/15 text-red-600 dark:bg-red-400/15 dark:text-red-400",
  orange:
    "bg-orange-500/15 text-orange-600 dark:bg-orange-400/15 dark:text-orange-400",
  amber:
    "bg-amber-500/15 text-amber-600 dark:bg-amber-400/15 dark:text-amber-400",
  yellow:
    "bg-yellow-500/15 text-yellow-700 dark:bg-yellow-400/15 dark:text-yellow-400",
  lime: "bg-lime-500/15 text-lime-700 dark:bg-lime-400/15 dark:text-lime-400",
  green:
    "bg-green-500/15 text-green-600 dark:bg-green-400/15 dark:text-green-400",
  emerald:
    "bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-400",
  teal: "bg-teal-500/15 text-teal-600 dark:bg-teal-400/15 dark:text-teal-400",
  cyan: "bg-cyan-500/15 text-cyan-700 dark:bg-cyan-400/15 dark:text-cyan-400",
  sky: "bg-sky-500/15 text-sky-600 dark:bg-sky-400/15 dark:text-sky-400",
  blue: "bg-blue-500/15 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400",
  indigo:
    "bg-indigo-500/15 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-400",
  violet:
    "bg-violet-500/15 text-violet-600 dark:bg-violet-400/15 dark:text-violet-400",
  purple:
    "bg-purple-500/15 text-purple-600 dark:bg-purple-400/15 dark:text-purple-400",
  fuchsia:
    "bg-fuchsia-500/15 text-fuchsia-600 dark:bg-fuchsia-400/15 dark:text-fuchsia-400",
  pink: "bg-pink-500/15 text-pink-600 dark:bg-pink-400/15 dark:text-pink-400",
  rose: "bg-rose-500/15 text-rose-600 dark:bg-rose-400/15 dark:text-rose-400",
  stone:
    "bg-stone-500/15 text-stone-600 dark:bg-stone-400/15 dark:text-stone-300",
  gray: "bg-gray-500/15 text-gray-600 dark:bg-gray-400/15 dark:text-gray-300",
} as const;

export type CategoryColor = keyof typeof CATEGORY_COLORS;

/** Tokens na ordem da paleta de escolha. */
export const CATEGORY_COLOR_NAMES = Object.keys(
  CATEGORY_COLORS,
) as CategoryColor[];

/** Nome de cada cor para leitores de tela, na paleta de escolha. */
export const CATEGORY_COLOR_LABELS: Record<CategoryColor, string> = {
  red: "Vermelho",
  orange: "Laranja",
  amber: "Âmbar",
  yellow: "Amarelo",
  lime: "Verde-limão",
  green: "Verde",
  emerald: "Esmeralda",
  teal: "Verde-azulado",
  cyan: "Ciano",
  sky: "Azul-claro",
  blue: "Azul",
  indigo: "Anil",
  violet: "Violeta",
  purple: "Roxo",
  fuchsia: "Fúcsia",
  pink: "Rosa",
  rose: "Rosa-avermelhado",
  stone: "Bege-acinzentado",
  gray: "Cinza",
};

/** Cor usada quando o token gravado não existe mais na paleta. */
export const FALLBACK_CATEGORY_COLOR: CategoryColor = "gray";

export function isCategoryColor(value: string): value is CategoryColor {
  return Object.hasOwn(CATEGORY_COLORS, value);
}

/** Classes de fundo e texto do token; token desconhecido cai no cinza. */
export function categoryColorClasses(color: string): string {
  return CATEGORY_COLORS[
    isCategoryColor(color) ? color : FALLBACK_CATEGORY_COLOR
  ];
}

/**
 * Só a classe de cor do texto do token (ex.: `text-orange-600
 * dark:text-orange-400`), para pintar formas de gráfico com `currentColor`.
 * Token desconhecido cai no cinza.
 */
export function categoryChartColorClass(color: string): string {
  return categoryColorClasses(color)
    .split(" ")
    .filter((name) => /(^|:)text-/.test(name))
    .join(" ");
}
