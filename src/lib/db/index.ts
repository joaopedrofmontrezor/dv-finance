import { Pool } from "@neondatabase/serverless";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/neon-serverless";

import * as schema from "./schema";

// Pool via WebSocket (suporta transações). O Node 24+ já tem `WebSocket` global.
// Não lança erro na importação se faltar `DATABASE_URL`, para o `next build`
// funcionar sem banco; a falha aparece na primeira consulta.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Com Fluid compute, a instância da função atende várias requisições e pode ser
// suspensa entre elas: isto faz a Vercel fechar as conexões ociosas antes de suspender.
// Fora da Vercel (local, CI, build) não faz nada.
attachDatabasePool(pool);

export const db = drizzle({ client: pool, schema });
