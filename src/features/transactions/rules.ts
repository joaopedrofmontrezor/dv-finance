import { dateKeyToOccurredAt, toDateKey } from "@/lib/dates";

/**
 * Descrição gravada: a digitada ou, se vazia, o nome da categoria (SPEC §4).
 * O schema já garante que, sem categoria, a descrição veio preenchida.
 */
export function resolveDescription(
  description: string,
  categoryName: string | null,
): string {
  const resolved = description.trim() || categoryName?.trim() || "";
  if (!resolved) {
    throw new Error("Lançamento sem descrição e sem categoria.");
  }
  return resolved;
}

/**
 * Instante gravado a partir do dia escolhido. Na edição, se o dia não mudou,
 * mantém o horário original (ex.: a hora de uma compra do Apple Pay).
 */
export function resolveOccurredAt(
  dateKey: string,
  previous: Date | null,
  now: Date = new Date(),
): Date {
  if (previous && toDateKey(previous) === dateKey) return previous;
  return dateKeyToOccurredAt(dateKey, now);
}

type CategoryCandidate = {
  id: string;
  type: string;
  archivedAt: Date | null;
};

/**
 * Se a categoria pode ser usada no lançamento: precisa ser do mesmo tipo e
 * estar ativa. Na edição, a categoria que o lançamento já tinha continua
 * valendo mesmo arquivada, para editar outro campo sem perdê-la.
 *
 * Quem chama já buscou a categoria filtrando pelo usuário da sessão.
 */
export function isCategoryAllowed(
  category: CategoryCandidate,
  type: string,
  currentCategoryId: string | null = null,
): boolean {
  if (category.type !== type) return false;
  return category.archivedAt === null || category.id === currentCategoryId;
}
