import { CategoryIcon } from "./category-icon";
import { UncategorizedIcon } from "./uncategorized-icon";

/**
 * Ícone da categoria; sem categoria, a etiqueta cinza de "A categorizar".
 * Decorativo: o nome aparece ao lado. Funciona em Server e Client Components.
 */
export function CategoryAvatar({
  category,
}: {
  category: { icon: string; color: string } | null;
}) {
  if (category) {
    return <CategoryIcon icon={category.icon} color={category.color} />;
  }
  return <UncategorizedIcon />;
}
