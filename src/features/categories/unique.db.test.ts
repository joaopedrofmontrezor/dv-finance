import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/db/errors";
import { categories } from "@/lib/db/schema";
import { insertCategory, insertUser } from "@/test/db/fixtures";
import { signInAs } from "@/test/db/session";

import {
  archiveCategory,
  createCategory,
  unarchiveCategory,
  updateCategory,
} from "./actions";
import { DEFAULT_CATEGORIES } from "./defaults";
import { ensureDefaultCategories } from "./seed";

const DUPLICATE = {
  ok: false,
  fieldErrors: { name: "Já existe uma categoria ativa com esse nome." },
};

let userId: string;

beforeEach(async () => {
  const user = await insertUser();
  userId = user.id;
  signInAs(user);
});

function values(name: string, type: "income" | "expense" = "expense") {
  return { name, type, icon: "utensils", color: "orange" };
}

describe("nome único entre as ativas", () => {
  it.each(["Mercado", "MERCADO", "mercado", "  Mercado  "])(
    "recusa %j quando já existe Mercado",
    async (name) => {
      await insertCategory(userId, { name: "Mercado" });

      expect(await createCategory(values(name))).toMatchObject(DUPLICATE);
      expect(await db.$count(categories)).toBe(1);
    },
  );

  it("ignora maiúsculas também nas letras acentuadas", async () => {
    await insertCategory(userId, { name: "Saúde" });

    expect(await createCategory(values("SAÚDE"))).toMatchObject(DUPLICATE);
  });

  it("aceita o mesmo nome no outro tipo e em outro usuário", async () => {
    const other = await insertUser("Outra pessoa");
    await insertCategory(userId, { name: "Outros" });
    await insertCategory(other.id, { name: "Reembolso" });

    expect(await createCategory(values("Outros", "income"))).toEqual({
      ok: true,
    });
    expect(await createCategory(values("Reembolso"))).toEqual({ ok: true });
  });

  it("recusa renomear para um nome em uso, e aceita mudar só a caixa do próprio", async () => {
    await insertCategory(userId, { name: "Mercado" });
    const leisure = await insertCategory(userId, { name: "Lazer" });

    expect(await updateCategory(leisure.id, values("mercado"))).toMatchObject(
      DUPLICATE,
    );
    expect(await updateCategory(leisure.id, values("LAZER"))).toEqual({
      ok: true,
    });
  });

  it("arquivar libera o nome; desarquivar com o nome em uso é recusado", async () => {
    const old = await insertCategory(userId, { name: "Mercado" });
    expect(await archiveCategory(old.id)).toEqual({ ok: true });
    expect(await createCategory(values("mercado"))).toEqual({ ok: true });

    expect(await unarchiveCategory(old.id)).toMatchObject({
      ok: false,
      error: expect.stringContaining("Renomeie uma delas"),
    });
    const [row] = await db
      .select()
      .from(categories)
      .where(eq(categories.id, old.id));
    expect(row.archivedAt).not.toBeNull();
  });

  it("com duas criações ao mesmo tempo, só uma passa", async () => {
    const results = await Promise.all([
      createCategory(values("Mercado")),
      createCategory(values("MERCADO")),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject(DUPLICATE);
  });
});

describe("key única por usuário", () => {
  it("recusa a mesma key, mesmo com a primeira arquivada", async () => {
    await insertCategory(userId, {
      name: "Comida",
      key: "food",
      archivedAt: new Date(),
    });

    const error = await insertCategory(userId, {
      name: "Alimentação",
      key: "food",
    }).catch((reason: unknown) => reason);

    expect(isUniqueViolation(error, "categories_user_key_uq")).toBe(true);
  });

  it("aceita várias sem key e a mesma key em outro usuário", async () => {
    const other = await insertUser("Outra pessoa");
    await insertCategory(userId, { name: "A" });
    await insertCategory(userId, { name: "B" });
    await insertCategory(userId, { name: "C", key: "food" });
    await insertCategory(other.id, { name: "C", key: "food" });

    expect(await db.$count(categories)).toBe(4);
  });
});

describe("ensureDefaultCategories", () => {
  it("cria todas uma vez só, mesmo com duas execuções ao mesmo tempo", async () => {
    const created = await Promise.all([
      ensureDefaultCategories(userId),
      ensureDefaultCategories(userId),
    ]);

    expect(created[0] + created[1]).toBe(DEFAULT_CATEGORIES.length);
    expect(await ensureDefaultCategories(userId)).toBe(0);
    expect(await db.$count(categories)).toBe(DEFAULT_CATEGORIES.length);
  });

  it("não recria a arquivada nem a renomeada", async () => {
    await insertCategory(userId, {
      name: "Comida",
      key: "food",
      archivedAt: new Date(),
    });
    await insertCategory(userId, { name: "Bichos", key: "pets" });

    expect(await ensureDefaultCategories(userId)).toBe(
      DEFAULT_CATEGORIES.length - 2,
    );
  });

  it("pula a padrão cujo nome já é de uma categoria do usuário", async () => {
    await insertCategory(userId, { name: "alimentação" });

    expect(await ensureDefaultCategories(userId)).toBe(
      DEFAULT_CATEGORIES.length - 1,
    );
  });
});
