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
 */
import { existsSync, readFileSync } from "node:fs";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { parseEnv } from "node:util";

import { describeDatabaseUrl, parseEnvFileArg } from "@/features/auth/cli";
import { createUserSchema } from "@/features/auth/schemas";

async function main() {
  const envFile = parseEnvFileArg(process.argv.slice(2));
  if (!existsSync(envFile)) {
    throw new Error(`Arquivo ${envFile} não encontrado.`);
  }

  // Aplica o arquivo por cima do ambiente do shell (o `process.loadEnvFile` não
  // sobrescreve variáveis já definidas): o banco é sempre o do arquivo escolhido.
  Object.assign(process.env, parseEnv(readFileSync(envFile, "utf8")));

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error(`DATABASE_URL não definida em ${envFile}.`);
  const databaseTarget = describeDatabaseUrl(databaseUrl);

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
