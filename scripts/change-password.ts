/**
 * Troca a senha de um usuário existente pelo terminal (não há "esqueci a senha"
 * no app, SPEC §9).
 *
 *   pnpm user:password                              # usa o .env.local (Neon `dev`)
 *   pnpm user:password --env-file .env.prod-admin   # outro banco (ex.: Production)
 *
 * Production: ver "Trocando a senha em Production" no docs/DEPLOY.md.
 *
 * Grava pelo adapter interno, com o hash de senha do próprio Better Auth, e
 * encerra todas as sessões do usuário (todos os aparelhos precisam logar de novo).
 * Os tokens de API do Atalho não são afetados.
 */
import { stdin } from "node:process";

import { isYes, parseEnvFileArg } from "@/features/auth/cli";
import { changePasswordSchema } from "@/features/auth/schemas";

import { applyEnvFile } from "./lib/env-file";
import { ask, askHidden } from "./lib/prompt";

async function main() {
  const envFile = parseEnvFileArg(process.argv.slice(2));
  const databaseTarget = applyEnvFile(envFile);

  if (!stdin.isTTY) {
    throw new Error(
      "Rode em um terminal interativo (a senha é digitada aqui).",
    );
  }

  console.log(`\nTrocar a senha · variáveis de ${envFile}\n`);

  const email = await ask("E-mail: ");
  const password = await askHidden("Nova senha: ");
  const confirmation = await askHidden("Repita a nova senha: ");

  if (password !== confirmation) throw new Error("As senhas não conferem.");

  const parsed = changePasswordSchema.safeParse({ email, password });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((issue) => issue.message).join(" "),
    );
  }
  const input = parsed.data;

  // Importa só agora: o pool do banco lê `DATABASE_URL` na importação.
  const { auth } = await import("@/lib/auth");
  const { db } = await import("@/lib/db");

  try {
    const ctx = await auth.$context;

    const found = await ctx.internalAdapter.findUserByEmail(input.email);
    if (!found) {
      throw new Error(`Nenhum usuário com o e-mail ${input.email}.`);
    }
    const { user } = found;

    // A conta com senha que o `user:create` cria. Sem ela, não há senha a trocar.
    if (!(await ctx.internalAdapter.findCredentialAccount(user.id))) {
      throw new Error(
        `O usuário ${user.email} não tem login por senha. Nada foi alterado.`,
      );
    }

    console.log("\nConfira antes de gravar:");
    console.log(`  Banco:  ${databaseTarget}`);
    console.log(`  Nome:   ${user.name}`);
    console.log(`  E-mail: ${user.email}`);
    console.log("  Todas as sessões abertas serão encerradas.\n");

    const answer = await ask("Trocar a senha deste usuário? (s/N) ");
    if (!isYes(answer)) {
      console.log("Cancelado. Nada foi gravado.");
      return;
    }

    const passwordHash = await ctx.password.hash(input.password);
    await ctx.internalAdapter.updatePassword(user.id, passwordHash);

    try {
      await ctx.internalAdapter.deleteUserSessions(user.id);
    } catch (error) {
      console.error(
        `\nA senha foi alterada, mas as sessões não foram encerradas (${error instanceof Error ? error.message : error}).` +
          "\nRode o script de novo para encerrá-las.",
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      "\nSenha alterada. Todas as sessões foram encerradas; faça login de novo nos seus aparelhos.",
    );
  } finally {
    await db.$client.end();
  }
}

main().catch((error: unknown) => {
  console.error(`\nErro: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
