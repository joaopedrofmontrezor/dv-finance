"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { CATEGORY_ACTIVE_NAME_UNIQUE, categories } from "@/lib/db/schema";
import { describeError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

import {
  type CategoryField,
  categoryIdSchema,
  categoryInputSchema,
  getCategoryFieldErrors,
  newCategoryInputSchema,
} from "./schemas";

export type CategoryActionResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<CategoryField, string>>;
    };

const INVALID_FORM = "Confira os campos destacados.";
const NOT_FOUND = "Categoria não encontrada.";
const DUPLICATE_NAME = "Já existe uma categoria ativa com esse nome.";
const DUPLICATE_ON_UNARCHIVE =
  "Já existe uma categoria ativa com esse nome. Renomeie uma delas antes de desarquivar.";
const UNEXPECTED = "Não foi possível salvar. Tente de novo.";

/**
 * Cria uma categoria do usuário da sessão. O tipo só é escolhido aqui: depois
 * não muda, para os lançamentos não apontarem para uma categoria do outro tipo.
 */
export async function createCategory(
  values: unknown,
): Promise<CategoryActionResult> {
  const user = await requireUser();

  const parsed = newCategoryInputSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;

  try {
    await db.insert(categories).values({
      userId: user.id,
      type: input.type,
      name: input.name,
      icon: input.icon,
      color: input.color,
    });
  } catch (error) {
    if (isUniqueViolation(error, CATEGORY_ACTIVE_NAME_UNIQUE)) {
      return duplicateName();
    }
    console.error(
      "[categories] falha ao criar categoria",
      describeError(error),
    );
    return { ok: false, error: UNEXPECTED };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Edita nome, ícone e cor de uma categoria do usuário da sessão (ativa ou
 * arquivada). Tipo e `key` não mudam.
 */
export async function updateCategory(
  id: unknown,
  values: unknown,
): Promise<CategoryActionResult> {
  const user = await requireUser();

  const parsedId = categoryIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const parsed = categoryInputSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;

  try {
    const updated = await db
      .update(categories)
      .set({ name: input.name, icon: input.icon, color: input.color })
      .where(ownCategory(parsedId.data, user.id))
      .returning({ id: categories.id });
    if (updated.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    if (isUniqueViolation(error, CATEGORY_ACTIVE_NAME_UNIQUE)) {
      return duplicateName();
    }
    console.error(
      "[categories] falha ao editar categoria",
      describeError(error),
    );
    return { ok: false, error: UNEXPECTED };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Arquiva uma categoria: some dos seletores, mas os lançamentos antigos
 * continuam com ela. Arquivar de novo mantém a data original.
 */
export async function archiveCategory(
  id: unknown,
): Promise<CategoryActionResult> {
  const user = await requireUser();

  const parsedId = categoryIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  try {
    const updated = await db
      .update(categories)
      .set({ archivedAt: sql`coalesce(${categories.archivedAt}, now())` })
      .where(ownCategory(parsedId.data, user.id))
      .returning({ id: categories.id });
    if (updated.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error(
      "[categories] falha ao arquivar categoria",
      describeError(error),
    );
    return { ok: false, error: "Não foi possível arquivar. Tente de novo." };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Desarquiva uma categoria. Se já existe uma ativa com o mesmo nome e tipo, o
 * banco recusa e o usuário precisa renomear uma delas.
 */
export async function unarchiveCategory(
  id: unknown,
): Promise<CategoryActionResult> {
  const user = await requireUser();

  const parsedId = categoryIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  try {
    const updated = await db
      .update(categories)
      .set({ archivedAt: null })
      .where(ownCategory(parsedId.data, user.id))
      .returning({ id: categories.id });
    if (updated.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    if (isUniqueViolation(error, CATEGORY_ACTIVE_NAME_UNIQUE)) {
      return { ok: false, error: DUPLICATE_ON_UNARCHIVE };
    }
    console.error(
      "[categories] falha ao desarquivar categoria",
      describeError(error),
    );
    return {
      ok: false,
      error: "Não foi possível desarquivar. Tente de novo.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Só a categoria pedida, e só se for do usuário da sessão. */
function ownCategory(id: string, userId: string) {
  return and(eq(categories.id, id), eq(categories.userId, userId));
}

function invalid(
  error: Parameters<typeof getCategoryFieldErrors>[0],
): CategoryActionResult {
  return {
    ok: false,
    error: INVALID_FORM,
    fieldErrors: getCategoryFieldErrors(error),
  };
}

function duplicateName(): CategoryActionResult {
  return {
    ok: false,
    error: INVALID_FORM,
    fieldErrors: { name: DUPLICATE_NAME },
  };
}
