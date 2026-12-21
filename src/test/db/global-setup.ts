import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";

import { resolveTestDatabaseUrl } from "./database-url";
import { connectNeonDriverOverTcp } from "./tcp-websocket";

/**
 * Uma vez por execução: recria o banco do zero e aplica as migrações do
 * `drizzle/`, as mesmas do `pnpm db:migrate` (que não serve aqui: o drizzle-kit
 * só se conecta pelo WebSocket do Neon).
 */
export default async function setup() {
  const connectionString = resolveTestDatabaseUrl();
  connectNeonDriverOverTcp();

  const pool = new Pool({ connectionString, max: 1 });
  try {
    await pool.query("select 1").catch(() => {
      throw new Error(
        "Não consegui conectar no Postgres de teste. Suba com `docker compose up -d --wait`.",
      );
    });
    await pool.query("drop schema if exists drizzle cascade");
    await pool.query("drop schema public cascade");
    await pool.query("create schema public");
    await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  } finally {
    await pool.end();
  }
}
