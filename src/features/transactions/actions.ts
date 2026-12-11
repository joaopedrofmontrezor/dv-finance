"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";
import { requireUser } from "@/lib/session";

import {
  isCategoryAllowed,
  resolveDescription,
  resolveOccurredAt,
} from "./rules";
import {
  getFieldErrors,
  transactionIdSchema,
  transactionInputSchema,
  type TransactionField,
  type TransactionInput,
} from "./schemas";

export type TransactionActionResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<TransactionField, string>>;
    };

const INVALID_FORM = "Confira os campos destacados.";
const NOT_FOUND = "Lançamento não encontrado.";
const UNEXPECTED = "Não foi possível salvar. Tente de novo.";

/**
 * Cria um lançamento manual. O usuário vem da sessão; nada do cliente diz de
 * quem é o lançamento.
 */
export async function createTransaction(
  values: unknown,
): Promise<TransactionActionResult> {
  const user = await requireUser();

  const parsed = transactionInputSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;

  try {
    const category = await findCategory(user.id, input, null);
    if (category === "invalid") return invalidCategory();

    await db.insert(transactions).values({
      userId: user.id,
      source: "manual",
      ...toColumns(input, category?.name ?? null),
      occurredAt: resolveOccurredAt(input.date, null),
    });
  } catch (error) {
    console.error("[transactions] falha ao criar lançamento", error);
    return { ok: false, error: UNEXPECTED };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Edita um lançamento do usuário da sessão. Os campos do Apple Pay e dos
 * recorrentes (`source`, estabelecimento, cartão, regra) não mudam.
 */
export async function updateTransaction(
  id: unknown,
  values: unknown,
): Promise<TransactionActionResult> {
  const user = await requireUser();

  const parsedId = transactionIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const parsed = transactionInputSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;

  try {
    const [current] = await db
      .select({
        occurredAt: transactions.occurredAt,
        categoryId: transactions.categoryId,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.id, parsedId.data),
          eq(transactions.userId, user.id),
        ),
      );
    if (!current) return { ok: false, error: NOT_FOUND };

    const category = await findCategory(user.id, input, current.categoryId);
    if (category === "invalid") return invalidCategory();

    const updated = await db
      .update(transactions)
      .set({
        ...toColumns(input, category?.name ?? null),
        occurredAt: resolveOccurredAt(input.date, current.occurredAt),
      })
      .where(
        and(
          eq(transactions.id, parsedId.data),
          eq(transactions.userId, user.id),
        ),
      )
      .returning({ id: transactions.id });
    if (updated.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[transactions] falha ao editar lançamento", error);
    return { ok: false, error: UNEXPECTED };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Exclui um lançamento do usuário da sessão. */
export async function deleteTransaction(
  id: unknown,
): Promise<TransactionActionResult> {
  const user = await requireUser();

  const parsedId = transactionIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  try {
    const deleted = await db
      .delete(transactions)
      .where(
        and(
          eq(transactions.id, parsedId.data),
          eq(transactions.userId, user.id),
        ),
      )
      .returning({ id: transactions.id });
    if (deleted.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[transactions] falha ao excluir lançamento", error);
    return { ok: false, error: "Não foi possível excluir. Tente de novo." };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

function toColumns(input: TransactionInput, categoryName: string | null) {
  return {
    type: input.type,
    amountCents: input.amountCents,
    description: resolveDescription(input.description, categoryName),
    categoryId: input.categoryId,
    nature: input.nature,
    notes: input.notes,
  };
}

/**
 * Categoria escolhida, buscada só entre as do usuário. `null` = sem
 * categoria; `"invalid"` = de outro usuário, de outro tipo ou arquivada.
 */
async function findCategory(
  userId: string,
  input: TransactionInput,
  currentCategoryId: string | null,
) {
  if (input.categoryId === null) return null;

  const [category] = await db
    .select({
      id: categories.id,
      name: categories.name,
      type: categories.type,
      archivedAt: categories.archivedAt,
    })
    .from(categories)
    .where(
      and(eq(categories.id, input.categoryId), eq(categories.userId, userId)),
    );

  if (
    !category ||
    !isCategoryAllowed(category, input.type, currentCategoryId)
  ) {
    return "invalid" as const;
  }
  return category;
}

function invalid(
  error: Parameters<typeof getFieldErrors>[0],
): TransactionActionResult {
  return { ok: false, error: INVALID_FORM, fieldErrors: getFieldErrors(error) };
}

function invalidCategory(): TransactionActionResult {
  return {
    ok: false,
    error: INVALID_FORM,
    fieldErrors: { categoryId: "Escolha uma categoria da lista." },
  };
}
