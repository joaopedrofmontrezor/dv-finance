// Funções puras do script `pnpm categories:seed` (scripts/seed-categories.ts).
import { parseEnvFileArg } from "@/features/auth/cli";

export type SeedCategoriesArgs = {
  envFile: string;
  /** Pula a confirmação (s/N); útil fora de um terminal interativo. */
  yes: boolean;
};

/** Lê `--yes`/`-y` e `--env-file <arquivo>` (sem a opção, `.env.local`). */
export function parseSeedCategoriesArgs(
  argv: readonly string[],
): SeedCategoriesArgs {
  const yes = argv.some((arg) => arg === "--yes" || arg === "-y");
  const rest = argv.filter((arg) => arg !== "--yes" && arg !== "-y");
  return { envFile: parseEnvFileArg(rest), yes };
}
