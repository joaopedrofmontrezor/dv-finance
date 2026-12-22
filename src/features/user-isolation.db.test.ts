import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import {
  apiTokens,
  budgets,
  categories,
  passkey,
  recurringRules,
  transactions,
} from "@/lib/db/schema";
import { normalizeMerchant } from "@/lib/merchant";
import {
  insertApiToken,
  insertBudget,
  insertCategory,
  insertPasskey,
  insertRule,
  insertTransaction,
  insertUser,
} from "@/test/db/fixtures";
import { signInAs } from "@/test/db/session";

import { revokeApiToken } from "./api-tokens/actions";
import { listApiTokens } from "./api-tokens/queries";
import { createBudget, deleteBudget, updateBudget } from "./budgets/actions";
import { getCategoryBudget, listBudgets } from "./budgets/queries";
import {
  archiveCategory,
  unarchiveCategory,
  updateCategory,
} from "./categories/actions";
import {
  listCategories,
  listCategoryFilterOptions,
  listCategoryOptions,
  listManagedCategories,
} from "./categories/queries";
import { suggestCategory } from "./categorization/suggest";
import {
  createRecurringRule,
  deleteRecurringRule,
  setRecurringRuleActive,
  updateRecurringRule,
} from "./recurring/actions";
import { deletePasskey } from "./passkeys/actions";
import { listPasskeys } from "./passkeys/queries";
import { generateDueRecurring, generateRule } from "./recurring/generate";
import { listRecurringRules } from "./recurring/queries";
import {
  listExpenseTotalsByCategory,
  listTopExpenseCategories,
} from "./reports/queries";
import {
  applyCategoryToSimilar,
  categorizeTransaction,
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from "./transactions/actions";
import {
  countSimilarUncategorized,
  countUncategorized,
  getLastApplePayTransaction,
  listRecentTransactions,
  listStatementDayTotals,
  listStatementTransactions,
  listUncategorized,
} from "./transactions/queries";
import { UNCATEGORIZED } from "./transactions/statement-params";

/**
 * SPEC §9: um usuário nunca vê nem altera dados de outro. `me` e `other` têm
 * os mesmos dados (mesmo estabelecimento, mesmas datas, mesmos nomes); só o
 * dono e os valores mudam.
 */

const MARCH = { startKey: "2026-03-01", endKey: "2026-03-31" };
const TODAY = "2026-03-15";
const MERCHANT = normalizeMerchant("Padaria São José");

/** `unit` diferente por usuário: uma soma misturada nunca bate. */
async function insertScenario(name: string, unit: number) {
  const user = await insertUser(name);
  const category = await insertCategory(user.id, { key: "food" });
  const archived = await insertCategory(user.id, {
    name: "Antiga",
    archivedAt: new Date("2026-01-01T00:00:00Z"),
  });
  const purchase = {
    source: "apple_pay" as const,
    description: "Padaria São José",
    merchantNormalized: MERCHANT.name,
  };
  const categorized = await insertTransaction(user.id, {
    ...purchase,
    amountCents: unit,
    categoryId: category.id,
  });
  const uncategorized = await insertTransaction(user.id, {
    ...purchase,
    amountCents: unit * 10,
  });
  const budget = await insertBudget(user.id, category.id, unit * 100);
  const rule = await insertRule(user.id, { categoryId: category.id });
  const token = await insertApiToken(user.id);
  const userPasskey = await insertPasskey(user.id);
  return {
    user,
    category,
    archived,
    categorized,
    uncategorized,
    budget,
    rule,
    token,
    passkey: userPasskey,
  };
}

type Scenario = Awaited<ReturnType<typeof insertScenario>>;

let me: Scenario;
let other: Scenario;

beforeEach(async () => {
  me = await insertScenario("Eu", 1);
  // Por último: sem o filtro, "o mais recente" seria o dele.
  other = await insertScenario("Outra pessoa", 7000);
  signInAs(me.user);
});

/** Tudo o que o usuário tem no banco. */
async function snapshot(userId: string) {
  return {
    categories: await db
      .select()
      .from(categories)
      .where(eq(categories.userId, userId))
      .orderBy(asc(categories.id)),
    transactions: await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(asc(transactions.id)),
    budgets: await db.select().from(budgets).where(eq(budgets.userId, userId)),
    rules: await db
      .select()
      .from(recurringRules)
      .where(eq(recurringRules.userId, userId)),
    tokens: await db
      .select()
      .from(apiTokens)
      .where(eq(apiTokens.userId, userId)),
    passkeys: await db.select().from(passkey).where(eq(passkey.userId, userId)),
  };
}

const ids = (rows: { id: string }[]) => rows.map((row) => row.id).sort();

function statement(category: string | null = null) {
  return {
    range: MARCH,
    filters: { type: null, category, nature: null, search: "" },
  };
}

describe("leituras só trazem dados do próprio usuário", () => {
  it("lançamentos", async () => {
    const mine = ids([me.categorized, me.uncategorized]);
    const id = me.user.id;

    expect(ids(await listRecentTransactions(id))).toEqual(mine);
    expect(ids(await listUncategorized(id))).toEqual([me.uncategorized.id]);
    expect(await countUncategorized(id)).toBe(1);
    expect(await countSimilarUncategorized(id, me.categorized)).toBe(1);
    expect((await getLastApplePayTransaction(id))?.id).toBeOneOf(mine);
  });

  it("extrato", async () => {
    const id = me.user.id;
    const list = async (category: string | null) =>
      ids((await listStatementTransactions(id, statement(category), 50)).items);

    expect(await list(null)).toEqual(ids([me.categorized, me.uncategorized]));
    expect(await list(UNCATEGORIZED)).toEqual([me.uncategorized.id]);
    // Id de outra pessoa colado na URL.
    expect(await list(other.category.id)).toEqual([]);
    expect(await listStatementDayTotals(id, statement())).toEqual([
      { dateKey: "2026-03-10", type: "expense", totalCents: 11 },
    ]);
  });

  it("categorias", async () => {
    const id = me.user.id;
    const options = await listCategoryOptions(id);
    const filters = await listCategoryFilterOptions(id);
    const managed = await listManagedCategories(id, "expense");

    expect(ids(await listCategories(id, "expense"))).toEqual([me.category.id]);
    expect(ids(options.expense)).toEqual([me.category.id]);
    expect(ids(filters.expense)).toEqual([me.category.id]);
    expect(ids(filters.archived)).toEqual([me.archived.id]);
    expect(ids(managed.active)).toEqual([me.category.id]);
    expect(ids(managed.archived)).toEqual([me.archived.id]);
  });

  it("metas", async () => {
    const id = me.user.id;

    expect(ids(await listBudgets(id, TODAY))).toEqual([me.budget.id]);
    expect(await getCategoryBudget(id, me.category.id, TODAY)).toEqual({
      limitCents: 100,
      spentCents: 1,
    });
    expect(await getCategoryBudget(id, other.category.id, TODAY)).toBeNull();
  });

  it("relatórios", async () => {
    const id = me.user.id;
    const food = expect.objectContaining({ id: me.category.id });

    expect(await listTopExpenseCategories(id, MARCH)).toEqual([
      { totalCents: 10, category: null },
      { totalCents: 1, category: food },
    ]);
    const totals = await listExpenseTotalsByCategory(id, MARCH);
    expect(totals).toHaveLength(2);
    expect(totals).toEqual(
      expect.arrayContaining([
        { totalCents: 10, nature: "variable", category: null },
        { totalCents: 1, nature: "variable", category: food },
      ]),
    );
  });

  it("recorrentes e tokens de API", async () => {
    expect(ids(await listRecurringRules(me.user.id))).toEqual([me.rule.id]);
    expect(ids(await listApiTokens(me.user.id))).toEqual([me.token.id]);
  });

  it("passkeys", async () => {
    expect(ids(await listPasskeys(me.user.id))).toEqual([me.passkey.id]);
  });

  it("sugestão de categoria, pelo histórico e pelas palavras-chave", async () => {
    // "padaria" casa com uma palavra-chave da categoria `food`.
    const newcomer = await insertUser("Sem dados");

    expect((await suggestCategory(me.user.id, MERCHANT))?.id).toBe(
      me.category.id,
    );
    expect(await suggestCategory(newcomer.id, MERCHANT)).toBeNull();
  });

  // A FK só confere o id, então o banco não impede uma referência cruzada. Se
  // surgir uma, os dados da categoria alheia não podem aparecer.
  it("a categoria de outra pessoa não aparece, mesmo ligada a um dado meu", async () => {
    const id = me.user.id;
    const categoryId = other.category.id;
    await db
      .update(transactions)
      .set({ categoryId })
      .where(eq(transactions.userId, id));
    await db
      .update(recurringRules)
      .set({ categoryId })
      .where(eq(recurringRules.userId, id));
    await db.update(budgets).set({ categoryId }).where(eq(budgets.userId, id));

    const recent = await listRecentTransactions(id);
    expect(recent.map((item) => item.category)).toEqual([null, null]);
    const rules = await listRecurringRules(id);
    expect(rules.map((rule) => rule.category)).toEqual([null]);
    expect(await listBudgets(id, TODAY)).toEqual([]);
    const total = (await listTopExpenseCategories(id, MARCH)).map(
      ({ category }) => category,
    );
    expect(total).toEqual([null]);
    expect(await listExpenseTotalsByCategory(id, MARCH)).toEqual([
      { totalCents: 11, nature: "variable", category: null },
    ]);
    // O histórico é ignorado; a palavra-chave leva à minha categoria.
    expect((await suggestCategory(id, MERCHANT))?.id).toBe(me.category.id);
  });
});

const transactionValues = (categoryId: string | null) => ({
  type: "expense",
  amountCents: 123,
  description: "Alterado",
  categoryId,
  date: "2026-03-10",
  nature: "variable",
  notes: "",
});

const ruleValues = (categoryId: string | null) => ({
  type: "expense",
  amountCents: 123,
  description: "Alterada",
  categoryId,
  nature: "fixed",
  frequency: "monthly",
  startDate: "2026-01-10",
  endDate: "",
});

const categoryValues = { name: "Alterada", icon: "utensils", color: "red" };

describe("ações com dados de outro usuário são recusadas e não mudam nada", () => {
  const attempts: [string, () => Promise<{ ok: boolean }>][] = [
    [
      "editar o lançamento",
      () => updateTransaction(other.categorized.id, transactionValues(null)),
    ],
    ["excluir o lançamento", () => deleteTransaction(other.categorized.id)],
    [
      "categorizar o lançamento",
      () =>
        categorizeTransaction({
          transactionId: other.uncategorized.id,
          categoryId: me.category.id,
        }),
    ],
    [
      "reaplicar a categoria do lançamento",
      () => applyCategoryToSimilar(other.categorized.id),
    ],
    [
      "criar um lançamento meu com a categoria",
      () => createTransaction(transactionValues(other.category.id)),
    ],
    [
      "mover um lançamento meu para a categoria",
      () =>
        updateTransaction(
          me.categorized.id,
          transactionValues(other.category.id),
        ),
    ],
    [
      "categorizar um lançamento meu com a categoria",
      () =>
        categorizeTransaction({
          transactionId: me.uncategorized.id,
          categoryId: other.category.id,
        }),
    ],
    [
      "editar a categoria",
      () => updateCategory(other.category.id, categoryValues),
    ],
    ["arquivar a categoria", () => archiveCategory(other.category.id)],
    ["desarquivar a categoria", () => unarchiveCategory(other.archived.id)],
    [
      "criar uma meta minha na categoria",
      () => createBudget({ categoryId: other.category.id, limitCents: 5 }),
    ],
    ["editar a meta", () => updateBudget(other.budget.id, { limitCents: 5 })],
    ["excluir a meta", () => deleteBudget(other.budget.id)],
    [
      "criar uma regra minha com a categoria",
      () => createRecurringRule(ruleValues(other.category.id)),
    ],
    [
      "editar a regra",
      () => updateRecurringRule(other.rule.id, ruleValues(null)),
    ],
    [
      "mover uma regra minha para a categoria",
      () => updateRecurringRule(me.rule.id, ruleValues(other.category.id)),
    ],
    ["pausar a regra", () => setRecurringRuleActive(other.rule.id, false)],
    ["reativar a regra", () => setRecurringRuleActive(other.rule.id, true)],
    ["excluir a regra", () => deleteRecurringRule(other.rule.id)],
    ["revogar o token", () => revokeApiToken(other.token.id)],
    ["remover a passkey", () => deletePasskey(other.passkey.id)],
  ];

  it.each(attempts)("%s", async (_, attempt) => {
    const before = [await snapshot(me.user.id), await snapshot(other.user.id)];

    expect(await attempt()).toMatchObject({ ok: false });

    const after = [await snapshot(me.user.id), await snapshot(other.user.id)];
    expect(after).toEqual(before);
  });
});

describe("ações com os próprios dados não atingem os do outro usuário", () => {
  it("reaplicar a categoria só alcança os meus lançamentos", async () => {
    const before = await snapshot(other.user.id);

    expect(await applyCategoryToSimilar(me.categorized.id)).toMatchObject({
      ok: true,
      count: 1,
    });

    expect(await countUncategorized(me.user.id)).toBe(0);
    expect(await snapshot(other.user.id)).toEqual(before);
  });

  it("remover a minha passkey não toca na do outro usuário", async () => {
    const before = await snapshot(other.user.id);

    expect(await deletePasskey(me.passkey.id)).toEqual({ ok: true });

    expect(await listPasskeys(me.user.id)).toEqual([]);
    expect(await snapshot(other.user.id)).toEqual(before);
  });

  it("gerar recorrentes só usa as minhas regras", async () => {
    const before = await snapshot(other.user.id);

    expect(await generateDueRecurring(me.user.id, TODAY)).toEqual({
      created: 3,
    });
    expect(await generateRule(me.user.id, other.rule.id, TODAY)).toBe(0);

    expect(await snapshot(other.user.id)).toEqual(before);
  });
});
