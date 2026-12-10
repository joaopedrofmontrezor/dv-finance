import { existsSync } from "node:fs";

import { defineConfig } from "drizzle-kit";

// O drizzle-kit não lê o `.env.local`. Na Vercel e no CI as variáveis já vêm do ambiente.
if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

// O drizzle-kit usa a conexão direta (sem pooler); o app usa `DATABASE_URL`.
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) {
  throw new Error("DATABASE_URL_UNPOOLED não definida (veja o .env.example).");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema",
  out: "./drizzle",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
