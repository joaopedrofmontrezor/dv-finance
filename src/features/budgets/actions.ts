"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { z } from "zod";

import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { BUDGET_CATEGORY_UNIQUE, budgets, categories } from "@/lib/db/schema";
import { describeError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

import {
  budgetCreateSchema,
  type BudgetField,
  budgetIdSchema,
  budgetUpdateSchema,
  getBudgetFieldErrors,
} from "./schemas";

export type BudgetActionResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<BudgetField, string>>;
    };

const INVALID_FORM = "Confira os campos destacados.";
const NOT_FOUND = "Meta não encontrada.";
const UNEXPECTED = "Não foi possível salvar. Tente de novo.";

/**
 * Cria a meta de uma categoria de saída ativa do usuário da sessão. Cada
 * categoria tem no máximo uma meta.
 */
export async function createBudget(
  values: unknown,
): Promise<BudgetActionResult> {
  const user = await requireUser();

  const parsed = budgetCreateSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const { categoryId, limitCents } = parsed.data;

  try {
    const [category] = await db
      .select({ type: categories.type, archivedAt: categories.archivedAt })
      .from(categories)
      .where(
        and(eq(categories.id, categoryId), eq(categories.userId, user.id)),
      );
    if (!category || category.type !== "expense" || category.archivedAt) {
      return fieldError("categoryId", "Escolha uma categoria da lista.");
    }

    await db
      .insert(budgets)
      .values({ userId: user.id, categoryId, limitCents });
  } catch (error) {
    if (isUniqueViolation(error, BUDGET_CATEGORY_UNIQUE)) {
      return fieldError("categoryId", "Essa categoria já tem uma meta.");
    }
    console.error("[budgets] falha ao criar meta", describeError(error));
    return { ok: false, error: UNEXPECTED };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Muda o limite de uma meta do usuário da sessão; a categoria fica. */
export async function updateBudget(
  id: unknown,
  values: unknown,
): Promise<BudgetActionResult> {
  const user = await requireUser();

  const parsedId = budgetIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const parsed = budgetUpdateSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);

  try {
    const updated = await db
      .update(budgets)
      .set({ limitCents: parsed.data.limitCents })
      .where(ownBudget(parsedId.data, user.id))
      .returning({ id: budgets.id });
    if (updated.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[budgets] falha ao editar meta", describeError(error));
    return { ok: false, error: UNEXPECTED };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Exclui uma meta do usuário da sessão. Os lançamentos não mudam. */
export async function deleteBudget(id: unknown): Promise<BudgetActionResult> {
  const user = await requireUser();

  const parsedId = budgetIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  try {
    const deleted = await db
      .delete(budgets)
      .where(ownBudget(parsedId.data, user.id))
      .returning({ id: budgets.id });
    if (deleted.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[budgets] falha ao excluir meta", describeError(error));
    return { ok: false, error: "Não foi possível excluir. Tente de novo." };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Só a meta pedida, e só se for do usuário da sessão. */
function ownBudget(id: string, userId: string) {
  return and(eq(budgets.id, id), eq(budgets.userId, userId));
}

function invalid(error: z.ZodError): BudgetActionResult {
  return {
    ok: false,
    error: INVALID_FORM,
    fieldErrors: getBudgetFieldErrors(error),
  };
}

function fieldError(field: BudgetField, message: string): BudgetActionResult {
  return { ok: false, error: INVALID_FORM, fieldErrors: { [field]: message } };
}
