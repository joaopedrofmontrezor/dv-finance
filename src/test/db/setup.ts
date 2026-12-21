import { sql } from "drizzle-orm";
import { afterAll, beforeEach, vi } from "vitest";

import { resolveTestDatabaseUrl } from "./database-url";
import { signInAs } from "./session";
import { connectNeonDriverOverTcp } from "./tcp-websocket";

// Roda antes de cada arquivo `*.db.test.ts`, e só deles.
//
// Os únicos `vi.mock` permitidos no projeto (CLAUDE.md, "Testes"): as Server
// Actions dependem da requisição do Next só nestes dois pontos. O banco nunca
// é simulado.
vi.mock("@/lib/session", async () => {
  const { requireTestUser } = await import("./session");
  return { requireUser: requireTestUser };
});
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

connectNeonDriverOverTcp();
// Antes de importar `@/lib/db`, que lê a variável na importação.
process.env.DATABASE_URL = resolveTestDatabaseUrl();
// Um teste nunca avisa o Healthchecks.io.
delete process.env.HEALTHCHECKS_RECURRING_URL;
delete process.env.HEALTHCHECKS_APPLE_PAY_URL;

const { db } = await import("@/lib/db");

beforeEach(async () => {
  signInAs(null);
  // Todas as tabelas do app apontam para `user`.
  await db.execute(sql`truncate table "user" cascade`);
});

afterAll(async () => {
  await db.$client.end();
});
