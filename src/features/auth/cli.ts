// Funções puras dos scripts `pnpm user:create` (scripts/create-user.ts) e
// `pnpm user:password` (scripts/change-password.ts). O `isYes` também é usado
// pelo `pnpm categories:seed` (scripts/seed-categories.ts).

export const DEFAULT_ENV_FILE = ".env.local";

/** Lê `--env-file <arquivo>` ou `--env-file=<arquivo>`. Sem a opção, `.env.local`. */
export function parseEnvFileArg(argv: readonly string[]): string {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (arg === "--env-file") {
      const value = argv[i + 1];
      if (!value || value.startsWith("--")) {
        throw new Error("Informe o arquivo: --env-file <arquivo>.");
      }
      return value;
    }

    if (arg.startsWith("--env-file=")) {
      const value = arg.slice("--env-file=".length);
      if (!value) throw new Error("Informe o arquivo: --env-file=<arquivo>.");
      return value;
    }

    // O pnpm repassa um `--` solto quando o comando é `pnpm user:create -- ...`.
    if (arg !== "--") throw new Error(`Opção desconhecida: ${arg}`);
  }

  return DEFAULT_ENV_FILE;
}

/** Host e nome do banco, sem usuário nem senha, para conferência antes de gravar. */
export function describeDatabaseUrl(connectionString: string): string {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL inválida.");
  }

  const database = url.pathname.replace(/^\//, "");
  return database ? `${url.host}/${database}` : url.host;
}

/** Resposta da confirmação `(s/N)`: só `s` ou `sim` (sem diferenciar maiúsculas) confirma. */
export function isYes(answer: string): boolean {
  return /^s(im)?$/i.test(answer.trim());
}
