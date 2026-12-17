import { daysLeftInMonth } from "@/lib/dates";

/**
 * Progresso das metas de gasto (SPEC §6). Lógica pura, sem banco: a tela de
 * Metas, o card da Início e o alerta do Atalho (#24) usam as mesmas contas.
 */

/** A partir deste % do limite, a meta entra em atenção. */
export const BUDGET_WARNING_PERCENT = 80;

/** ok (< 80%), atenção (80–99%) ou estourou (≥ 100%). */
export const BUDGET_STATUSES = ["ok", "warning", "over"] as const;
export type BudgetStatus = (typeof BUDGET_STATUSES)[number];

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
  ok: "Dentro do limite",
  warning: "Atenção",
  over: "Estourou",
};

export type BudgetProgress = {
  spentCents: number;
  limitCents: number;
  /** % do limite já gasto, arredondado para baixo (99,9% → 99). Passa de 100. */
  percent: number;
  status: BudgetStatus;
  /** Limite − gasto; negativo quando estourou. */
  remainingCents: number;
  /**
   * Quanto dá para gastar por dia até o fim do mês, contando hoje, com os
   * centavos arredondados para baixo. `null` quando não resta nada.
   */
  dailyAvailableCents: number | null;
};

function assertAmounts(spentCents: number, limitCents: number) {
  if (!Number.isSafeInteger(spentCents) || spentCents < 0) {
    throw new RangeError(`Gasto inválido: ${spentCents}`);
  }
  if (!Number.isSafeInteger(limitCents) || limitCents <= 0) {
    throw new RangeError(`Limite inválido: ${limitCents}`);
  }
}

/**
 * Situação da meta, só com inteiros: estourou com gasto ≥ limite; atenção com
 * gasto ≥ 80% do limite.
 */
export function budgetStatus(
  spentCents: number,
  limitCents: number,
): BudgetStatus {
  assertAmounts(spentCents, limitCents);
  if (spentCents >= limitCents) return "over";
  if (spentCents * 100 >= limitCents * BUDGET_WARNING_PERCENT) return "warning";
  return "ok";
}

/**
 * % do limite gasto, arredondado para baixo: o número na tela nunca diz 100%
 * antes de estourar, nem 80% antes da atenção.
 */
export function budgetPercent(spentCents: number, limitCents: number): number {
  assertAmounts(spentCents, limitCents);
  return Math.floor((spentCents * 100) / limitCents);
}

/** Progresso de uma meta no mês de `todayKey` (hoje em São Paulo). */
export function computeBudgetProgress(
  { spentCents, limitCents }: { spentCents: number; limitCents: number },
  todayKey: string,
): BudgetProgress {
  const remainingCents = limitCents - spentCents;
  return {
    spentCents,
    limitCents,
    percent: budgetPercent(spentCents, limitCents),
    status: budgetStatus(spentCents, limitCents),
    remainingCents,
    dailyAvailableCents:
      remainingCents > 0
        ? Math.floor(remainingCents / daysLeftInMonth(todayKey))
        : null,
  };
}

/** Meta que aparece no card da Início: em atenção ou estourada. */
export function isBudgetAlert(status: BudgetStatus): boolean {
  return status !== "ok";
}

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

/**
 * Ordem da lista de metas: a de maior % do limite gasto primeiro; empate pelo
 * nome da categoria. Compara a fração exata, não o % arredondado. Devolve um
 * array novo.
 */
export function sortBudgets<
  T extends {
    progress: Pick<BudgetProgress, "spentCents" | "limitCents">;
    category: { name: string };
  },
>(list: readonly T[]): T[] {
  const ratio = (item: T) =>
    item.progress.spentCents / item.progress.limitCents;
  return [...list].sort(
    (a, b) =>
      ratio(b) - ratio(a) || collator.compare(a.category.name, b.category.name),
  );
}
