/**
 * Cria as categorias padrão (SPEC §7) para todos os usuários do banco. Idempotente:
 * só insere as que faltam, então pode rodar quantas vezes for preciso.
 * O `pnpm user:create` já faz isso para usuários novos; este script serve para os
 * que existiam antes das categorias.
 *
 *   pnpm categories:seed                              # usa o .env.local (Neon `dev`)
 *   pnpm categories:seed --env-file .env.prod-admin   # outro banco (ex.: Production)
 *   pnpm categories:seed --yes                        # sem pedir confirmação
 */
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";

import { parseSeedCategoriesArgs } from "@/features/categories/cli";

import { applyEnvFile } from "./lib/env-file";

async function main() {
  const { envFile, yes } = parseSeedCategoriesArgs(process.argv.slice(2));
  const databaseTarget = applyEnvFile(envFile);

  // Importa só agora: o pool do banco lê `DATABASE_URL` na importação.
  const { db } = await import("@/lib/db");
  const { user } = await import("@/lib/db/schema");
  const { ensureDefaultCategories } =
    await import("@/features/categories/seed");

  try {
    const users = await db
      .select({ id: user.id, email: user.email })
      .from(user)
      .orderBy(user.createdAt);

    console.log(`\nCategorias padrão · variáveis de ${envFile}`);
    console.log(`  Banco:    ${databaseTarget}`);
    console.log(`  Usuários: ${users.length}\n`);

    if (users.length === 0) {
      console.log("Nenhum usuário. Nada a fazer.");
      return;
    }

    if (!yes) {
      if (!stdin.isTTY) {
        throw new Error(
          "Rode em um terminal interativo ou confirme com --yes.",
        );
      }
      const answer = await ask("Criar as categorias que faltam? (s/N) ");
      if (!/^s(im)?$/i.test(answer.trim())) {
        console.log("Cancelado. Nada foi gravado.");
        return;
      }
    }

    for (const { id, email } of users) {
      const inserted = await ensureDefaultCategories(id);
      console.log(`  ${email}: ${inserted} categoria(s) inserida(s)`);
    }
    console.log("\nPronto.");
  } finally {
    await db.$client.end();
  }
}

async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    return await rl.question(question);
  } finally {
    rl.close();
  }
}

main().catch((error: unknown) => {
  console.error(`\nErro: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
