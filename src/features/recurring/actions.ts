"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { isCategoryAllowed } from "@/features/transactions/rules";
import { todayKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { categories, recurringRules } from "@/lib/db/schema";
import { describeError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

import { generateRule } from "./generate";
import { lastGeneratedOnOnResume } from "./occurrences";
import { toRuleColumns } from "./rules";
import {
  getRecurringFieldErrors,
  type RecurringRuleField,
  type RecurringRuleInput,
  recurringRuleIdSchema,
  recurringRuleInputSchema,
} from "./schemas";

export type RecurringActionResult =
  | {
      ok: true;
      /** Lançamentos criados agora pela regra (ocorrências até hoje). */
      created: number;
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Partial<Record<RecurringRuleField, string>>;
    };

const INVALID_FORM = "Confira os campos destacados.";
const NOT_FOUND = "Regra não encontrada.";
const UNEXPECTED = "Não foi possível salvar. Tente de novo.";

/**
 * Cria uma regra do usuário da sessão e já gera as ocorrências até hoje (uma
 * regra com início no mês passado cria os lançamentos que faltam).
 */
export async function createRecurringRule(
  values: unknown,
): Promise<RecurringActionResult> {
  const user = await requireUser();

  const parsed = recurringRuleInputSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;

  let ruleId: string;
  try {
    const category = await findCategory(user.id, input, null);
    if (category === "invalid") return invalidCategory();

    const [rule] = await db
      .insert(recurringRules)
      .values({
        userId: user.id,
        ...toRuleColumns(input, category?.name ?? null),
      })
      .returning({ id: recurringRules.id });
    ruleId = rule.id;
  } catch (error) {
    console.error("[recurring] falha ao criar regra", describeError(error));
    return { ok: false, error: UNEXPECTED };
  }

  const created = await generateNow(user.id, ruleId);
  revalidatePath("/", "layout");
  return { ok: true, created };
}

/**
 * Edita uma regra do usuário da sessão. Só o futuro muda: o
 * `last_generated_on` e os lançamentos já gerados ficam como estão
 * (SPEC §8, §11).
 */
export async function updateRecurringRule(
  id: unknown,
  values: unknown,
): Promise<RecurringActionResult> {
  const user = await requireUser();

  const parsedId = recurringRuleIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const parsed = recurringRuleInputSchema.safeParse(values);
  if (!parsed.success) return invalid(parsed.error);
  const input = parsed.data;

  try {
    const [current] = await db
      .select({ categoryId: recurringRules.categoryId })
      .from(recurringRules)
      .where(ownRule(parsedId.data, user.id));
    if (!current) return { ok: false, error: NOT_FOUND };

    const category = await findCategory(user.id, input, current.categoryId);
    if (category === "invalid") return invalidCategory();

    const updated = await db
      .update(recurringRules)
      .set(toRuleColumns(input, category?.name ?? null))
      .where(ownRule(parsedId.data, user.id))
      .returning({ id: recurringRules.id });
    if (updated.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[recurring] falha ao editar regra", describeError(error));
    return { ok: false, error: UNEXPECTED };
  }

  // Ex.: uma regra que ainda não tinha começado passou a ter início no passado.
  const created = await generateNow(user.id, parsedId.data);
  revalidatePath("/", "layout");
  return { ok: true, created };
}

/**
 * Pausa ou reativa uma regra. Pausada, não gera nada; ao reativar, o período
 * pausado não é gerado e a regra volta a valer de hoje em diante.
 */
export async function setRecurringRuleActive(
  id: unknown,
  active: unknown,
): Promise<RecurringActionResult> {
  const user = await requireUser();

  const parsedId = recurringRuleIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const parsedActive = z.boolean().safeParse(active);
  if (!parsedActive.success) return { ok: false, error: UNEXPECTED };

  try {
    const [current] = await db
      .select({ lastGeneratedOn: recurringRules.lastGeneratedOn })
      .from(recurringRules)
      .where(ownRule(parsedId.data, user.id));
    if (!current) return { ok: false, error: NOT_FOUND };

    await db
      .update(recurringRules)
      .set(
        parsedActive.data
          ? {
              active: true,
              lastGeneratedOn: lastGeneratedOnOnResume(
                current.lastGeneratedOn,
                todayKey(),
              ),
            }
          : { active: false },
      )
      .where(ownRule(parsedId.data, user.id));
  } catch (error) {
    console.error(
      "[recurring] falha ao pausar/ativar regra",
      describeError(error),
    );
    return { ok: false, error: UNEXPECTED };
  }

  const created = parsedActive.data
    ? await generateNow(user.id, parsedId.data)
    : 0;
  revalidatePath("/", "layout");
  return { ok: true, created };
}

/**
 * Exclui uma regra do usuário da sessão. Os lançamentos já gerados continuam
 * no extrato (a FK vira `null`).
 */
export async function deleteRecurringRule(
  id: unknown,
): Promise<RecurringActionResult> {
  const user = await requireUser();

  const parsedId = recurringRuleIdSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };

  try {
    const deleted = await db
      .delete(recurringRules)
      .where(ownRule(parsedId.data, user.id))
      .returning({ id: recurringRules.id });
    if (deleted.length === 0) return { ok: false, error: NOT_FOUND };
  } catch (error) {
    console.error("[recurring] falha ao excluir regra", describeError(error));
    return { ok: false, error: "Não foi possível excluir. Tente de novo." };
  }

  revalidatePath("/", "layout");
  return { ok: true, created: 0 };
}

/**
 * Gera as ocorrências vencidas da regra logo depois de salvar: sem isso, uma
 * regra criada depois da geração do dia só geraria amanhã. Se falhar, a regra
 * fica salva e o cron completa depois.
 */
async function generateNow(userId: string, ruleId: string): Promise<number> {
  try {
    return await generateRule(userId, ruleId, todayKey());
  } catch (error) {
    console.error(
      "[recurring] falha ao gerar ao salvar a regra",
      describeError(error),
    );
    return 0;
  }
}

/** Só a regra pedida, e só se for do usuário da sessão. */
function ownRule(id: string, userId: string) {
  return and(eq(recurringRules.id, id), eq(recurringRules.userId, userId));
}

/**
 * Categoria escolhida, buscada só entre as do usuário. `null` = sem
 * categoria; `"invalid"` = de outro usuário, de outro tipo ou arquivada (a
 * que a regra já tinha continua valendo, mesmo arquivada).
 */
async function findCategory(
  userId: string,
  input: RecurringRuleInput,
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

function invalid(error: z.ZodError): RecurringActionResult {
  return {
    ok: false,
    error: INVALID_FORM,
    fieldErrors: getRecurringFieldErrors(error),
  };
}

function invalidCategory(): RecurringActionResult {
  return {
    ok: false,
    error: INVALID_FORM,
    fieldErrors: { categoryId: "Escolha uma categoria da lista." },
  };
}
