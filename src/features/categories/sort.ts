import { OTHER_CATEGORY_KEYS } from "./defaults";

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

type Sortable = { name: string; key: string | null };

function isOther(category: Sortable): boolean {
  return (
    category.key !== null &&
    (OTHER_CATEGORY_KEYS as readonly string[]).includes(category.key)
  );
}

/**
 * Ordem de exibição: alfabética em pt-BR (sem diferenciar acentos nem
 * maiúsculas), com as categorias "Outros" no fim. Devolve um array novo.
 */
export function sortCategories<T extends Sortable>(list: readonly T[]): T[] {
  return [...list].sort(
    (a, b) =>
      Number(isOther(a)) - Number(isOther(b)) ||
      collator.compare(a.name, b.name),
  );
}
