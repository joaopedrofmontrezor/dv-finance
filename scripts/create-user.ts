/**
 * Cria um usuário (o cadastro público é desabilitado, SPEC §9).
 *
 *   pnpm user:create                              # usa o .env.local (Neon `dev`)
 *   pnpm user:create --env-file .env.prod-admin   # outro banco (ex.: Production)
 *
 * Production: ver "Criando o usuário em Production" no docs/DEPLOY.md.
 *
 * O `disableSignUp` do Better Auth também recusa o `auth.api.signUpEmail` no servidor,
 * então o usuário é criado pelo adapter interno, com o hash de senha do próprio Better Auth.
 *
 * Em seguida cria as categorias padrão do usuário (SPEC §7).
 */
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";

import { parseEnvFileArg } from "@/features/auth/cli";
import { createUserSchema } from "@/features/auth/schemas";

import { applyEnvFile } from "./lib/env-file";

async function main() {
  const envFile = parseEnvFileArg(process.argv.slice(2));
  const databaseTarget = applyEnvFile(envFile);

  if (!stdin.isTTY) {
    throw new Error(
      "Rode em um terminal interativo (a senha é digitada aqui).",
    );
  }

  console.log(`\nCriar usuário · variáveis de ${envFile}\n`);

  const name = await ask("Nome: ");
  const email = await ask("E-mail: ");
  const password = await askHidden("Senha: ");
  const confirmation = await askHidden("Repita a senha: ");

  if (password !== confirmation) throw new Error("As senhas não conferem.");

  const parsed = createUserSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues.map((issue) => issue.message).join(" "),
    );
  }
  const input = parsed.data;

  console.log("\nConfira antes de gravar:");
  console.log(`  Banco:  ${databaseTarget}`);
  console.log(`  Nome:   ${input.name}`);
  console.log(`  E-mail: ${input.email}\n`);

  const answer = await ask("Criar este usuário? (s/N) ");
  if (!/^s(im)?$/i.test(answer.trim())) {
    console.log("Cancelado. Nada foi gravado.");
    return;
  }

  // Importa só agora: o pool do banco lê `DATABASE_URL` na importação.
  const { auth } = await import("@/lib/auth");
  const { db } = await import("@/lib/db");
  const { ensureDefaultCategories } =
    await import("@/features/categories/seed");

  try {
    const ctx = await auth.$context;

    if (await ctx.internalAdapter.findUserByEmail(input.email)) {
      throw new Error(`Já existe um usuário com o e-mail ${input.email}.`);
    }

    const passwordHash = await ctx.password.hash(input.password);
    const user = await ctx.internalAdapter.createUser(
      { name: input.name, email: input.email, emailVerified: false },
      { method: "email-password" },
    );

    try {
      // Mesmo formato do cadastro por e-mail e senha do Better Auth.
      await ctx.internalAdapter.linkAccount({
        userId: user.id,
        providerId: "credential",
        accountId: user.id,
        password: passwordHash,
      });
    } catch (error) {
      // Sem a conta com senha o usuário não consegue logar: desfaz.
      await ctx.internalAdapter.deleteUser(user.id);
      throw error;
    }

    console.log(`\nUsuário criado: ${user.email} (id ${user.id}).`);

    // O usuário já consegue logar; se o seed falhar, não desfaz: basta rodá-lo
    // de novo, que é idempotente.
    try {
      const inserted = await ensureDefaultCategories(user.id);
      console.log(`Categorias padrão criadas: ${inserted}.`);
    } catch (error) {
      console.error(
        `\nAviso: as categorias padrão não foram criadas (${error instanceof Error ? error.message : error}).` +
          `\nRode \`pnpm categories:seed --env-file ${envFile}\` para criá-las.`,
      );
      process.exitCode = 1;
    }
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

/** Lê uma linha sem mostrar o que é digitado. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";

    const finish = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };

    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          finish();
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          // Ctrl+C
          finish();
          reject(new Error("Cancelado."));
          return;
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        if (char >= " ") value += char;
      }
    };

    stdin.on("data", onData);
  });
}

main().catch((error: unknown) => {
  console.error(`\nErro: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
