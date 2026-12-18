"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";
import type { TransactionType } from "@/lib/db/schema/transactions";
import { describeError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

import { countSimilarUncategorized } from "./queries";
import {
  isCategoryAllowed,
  resolveDescription,
  resolveOccurredAt,
} from "./rules";
import {
  categorizeInputSchema,
  getFieldErrors,
  transactionIdSchema,
  transactionInputSchema,
  type TransactionField,
  type TransactionInput,
} from "./schemas";
import {
  shouldOfferApplyToSimilar,
  type SimilarPrompt,
  similarUncategorizedConditions,
} from "./similar";

export type TransactionActionResult =
  | {
      ok: true;
      /** Pergunta "Aplicar a outros N lançamentos…?", quando couber (edição). */
      similar?: SimilarPrompt | null;
    }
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
    console.error(
      "[transactions] falha ao criar lançamento",
      describeError(error),
    );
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

  let previous: {
    categoryId: string | null;
    merchantNormalized: string | null;
  };
  let columns: ReturnType<typeof toColumns>;
  let categoryName: string | null;
  try {
    const [current] = await db
      .select({
        occurredAt: transactions.occurredAt,
        categoryId: transactions.categoryId,
        merchantNormalized: transactions.merchantNormalized,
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

    columns = toColumns(input, category?.name ?? null);
    const updated = await db
      .update(transactions)
      .set({
        ...columns,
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

    previous = current;
    categoryName = category?.name ?? null;
  } catch (error) {
    console.error(
      "[transactions] falha ao editar lançamento",
      describeError(error),
    );
    return { ok: false, error: UNEXPECTED };
  }

  // Já salvou: se a contagem falhar, só não pergunta.
  const similar =
    categoryName && input.categoryId
      ? await buildSimilarPrompt(user.id, {
          id: parsedId.data,
          type: input.type,
          merchantNormalized: previous.merchantNormalized,
          previousCategoryId: previous.categoryId,
          nextCategoryId: input.categoryId,
          merchantLabel: columns.description,
          categoryName,
        })
      : null;

  revalidatePath("/", "layout");
  return { ok: true, similar };
}

export type CategorizeResult =
  | { ok: true; categoryName: string; similar: SimilarPrompt | null }
  | { ok: false; error: string };

/**
 * Categoriza um lançamento em um toque (lista "A categorizar"). Só muda a
 * categoria: descrição, valor e data ficam como estão. Se houver outros sem
 * categoria no mesmo estabelecimento, devolve a pergunta para reaplicar.
 */
export async function categorizeTransaction(
  values: unknown,
): Promise<CategorizeResult> {
  const user = await requireUser();

  const parsed = categorizeInputSchema.safeParse(values);
  if (!parsed.success) return { ok: false, error: NOT_FOUND };
  const { transactionId, categoryId } = parsed.data;

  let current: {
    type: TransactionType;
    categoryId: string | null;
    merchantNormalized: string | null;
    description: string;
  };
  let categoryName: string;
  try {
    const [row] = await db
      .select({
        type: transactions.type,
        categoryId: transactions.categoryId,
        merchantNormalized: transactions.merchantNormalized,
        description: transactions.description,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, user.id),
        ),
      );
    if (!row) return { ok: false, error: NOT_FOUND };
    current = row;

    const [category] = await db
      .select({
        id: categories.id,
        name: categories.name,
        type: categories.type,
        archivedAt: categories.archivedAt,
      })
      .from(categories)
      .where(
        and(eq(categories.id, categoryId), eq(categories.userId, user.id)),
      );
    if (
      !category ||
      !isCategoryAllowed(category, current.type, current.categoryId)
    ) {
      return { ok: false, error: "Escolha uma categoria da lista." };
    }
    categoryName = category.name;

    const updated = await db
      .update(transactions)
      .set({ categoryId })
      .where(
        and(
          eq(transactions.id, transactionId),
          eq(transactions.userId, user.id),
        ),
      )
      .returning({ id: transactions.id });
    if (updated.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error(
      "[transactions] falha ao categorizar lançamento",
      describeError(error),
    );
    return { ok: false, error: UNEXPECTED };
  }

  const similar = await buildSimilarPrompt(user.id, {
    id: transactionId,
    type: current.type,
    merchantNormalized: current.merchantNormalized,
    previousCategoryId: current.categoryId,
    nextCategoryId: categoryId,
    merchantLabel: current.description,
    categoryName,
  });

  revalidatePath("/", "layout");
  return { ok: true, categoryName, similar };
}

export type ApplyToSimilarResult =
  | { ok: true; count: number; categoryName: string }
  | { ok: false; error: string };

/**
 * "Aplicar a outros N lançamentos": leva a categoria do lançamento de
 * referência para os outros **sem categoria** do mesmo estabelecimento e
 * tipo. Lançamentos que já têm categoria nunca são alterados (regra em
 * `similarUncategorizedConditions`). A categoria sai do próprio lançamento,
 * no banco: o cliente só diz qual é ele.
 */
export async function applyCategoryToSimilar(
  transactionId: unknown,
): Promise<ApplyToSimilarResult> {
  const user = await requireUser();

  const parsedId = transactionIdSchema.safeParse(transactionId);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  let result: { count: number; categoryName: string };
  try {
    const [source] = await db
      .select({
        id: transactions.id,
        type: transactions.type,
        merchantNormalized: transactions.merchantNormalized,
        category: {
          id: categories.id,
          name: categories.name,
          type: categories.type,
          archivedAt: categories.archivedAt,
        },
      })
      .from(transactions)
      .leftJoin(
        categories,
        and(
          eq(categories.id, transactions.categoryId),
          eq(categories.userId, user.id),
        ),
      )
      .where(
        and(
          eq(transactions.id, parsedId.data),
          eq(transactions.userId, user.id),
        ),
      );
    if (!source) return { ok: false, error: NOT_FOUND };

    // Categoria removida ou arquivada no meio do caminho: não espalha.
    const { category } = source;
    if (!category || !isCategoryAllowed(category, source.type)) {
      return {
        ok: false,
        error: "A categoria deste lançamento mudou. Tente de novo.",
      };
    }

    const conditions = similarUncategorizedConditions(user.id, source);
    const updated = conditions
      ? await db
          .update(transactions)
          .set({ categoryId: category.id })
          .where(conditions)
          .returning({ id: transactions.id })
      : [];
    result = { count: updated.length, categoryName: category.name };
  } catch (error) {
    console.error(
      "[transactions] falha ao reaplicar categoria",
      describeError(error),
    );
    return {
      ok: false,
      error: "Não foi possível aplicar. Tente de novo.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true, ...result };
}

/**
 * Pergunta "Aplicar a outros N…?" depois de salvar a categoria, ou `null`
 * quando não cabe. A categoria já foi salva: se a contagem falhar, só não
 * pergunta.
 */
async function buildSimilarPrompt(
  userId: string,
  params: {
    id: string;
    type: TransactionType;
    merchantNormalized: string | null;
    previousCategoryId: string | null;
    nextCategoryId: string;
    merchantLabel: string;
    categoryName: string;
  },
): Promise<SimilarPrompt | null> {
  if (!shouldOfferApplyToSimilar(params)) return null;

  try {
    const count = await countSimilarUncategorized(userId, params);
    if (count === 0) return null;
    return {
      transactionId: params.id,
      count,
      merchantLabel: params.merchantLabel,
      categoryName: params.categoryName,
    };
  } catch (error) {
    console.error(
      "[transactions] falha ao contar parecidos",
      describeError(error),
    );
    return null;
  }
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
    console.error(
      "[transactions] falha ao excluir lançamento",
      describeError(error),
    );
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
