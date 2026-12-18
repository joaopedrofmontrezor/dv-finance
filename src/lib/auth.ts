import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { authLog } from "@/lib/auth-logger";
import { resolveAuthBaseURL } from "@/lib/auth-url";
import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";

const DAY_IN_SECONDS = 60 * 60 * 24;

// Configuração do Better Auth (SPEC §9). O segredo vem de `BETTER_AUTH_SECRET`.
export const auth = betterAuth({
  appName: "DV Finance",
  baseURL: resolveAuthBaseURL(process.env),
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    // Sem cadastro público: usuários são criados pelo `pnpm user:create`.
    // Isto também recusa `auth.api.signUpEmail` chamado pelo servidor.
    disableSignUp: true,
  },
  session: {
    // Sessão longa, para não precisar logar toda hora no iPhone.
    expiresIn: 60 * DAY_IN_SECONDS,
    // Renova a validade no máximo uma vez por dia de uso.
    updateAge: DAY_IN_SECONDS,
  },
  rateLimit: {
    // Na memória, cada instância da Vercel teria a própria contagem; no banco
    // (tabela `rate_limit`) ela vale para todas. Regras padrão do Better Auth:
    // 100 requisições a cada 10 s e 3 a cada 10 s no login. Só liga com
    // `NODE_ENV=production` (Production e previews).
    // IP do cliente: `x-forwarded-for`, que a Vercel sobrescreve com um único
    // endereço (docs/DEPLOY.md, "Rate limit do login").
    storage: "database",
  },
  // O logger padrão loga o erro do banco inteiro, com a consulta e os
  // parâmetros (ex.: o token da sessão). Nível padrão: `warn`. (SPEC §9, #73)
  logger: { log: authLog },
  // Precisa ser o último plugin: grava os cookies quando a API é chamada de Server Actions.
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
