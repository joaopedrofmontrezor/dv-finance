import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

import { describeDatabaseUrl } from "@/features/auth/cli";

/**
 * Aplica o arquivo de variáveis por cima do ambiente do shell (o
 * `process.loadEnvFile` não sobrescreve variáveis já definidas): o banco é
 * sempre o do arquivo escolhido. Devolve o banco (host/nome) para conferência.
 *
 * Chame antes de importar `@/lib/db`, que lê `DATABASE_URL` na importação.
 */
export function applyEnvFile(envFile: string): string {
  if (!existsSync(envFile)) {
    throw new Error(`Arquivo ${envFile} não encontrado.`);
  }

  Object.assign(process.env, parseEnv(readFileSync(envFile, "utf8")));

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error(`DATABASE_URL não definida em ${envFile}.`);
  return describeDatabaseUrl(databaseUrl);
}
