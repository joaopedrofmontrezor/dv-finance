# DV Finance

[![CI](https://github.com/joaopedrofmontrezor/dv-finance/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/joaopedrofmontrezor/dv-finance/actions/workflows/ci.yml)

App pessoal de finanças (PWA para iPhone) com registro automático das compras feitas com Apple Pay. A especificação completa está em [`docs/SPEC.md`](docs/SPEC.md).

## Pré-requisitos

- Node.js 24 LTS (versões mais novas costumam funcionar; a referência é a 24)
- pnpm 12.28.0 (`corepack enable` usa a versão fixada no `package.json`)

## Instalação

```bash
pnpm install
cp .env.example .env.local   # preencha as variáveis
pnpm dev                     # http://localhost:3000
```

## Comandos

| Comando                | Uso                                   |
| ---------------------- | ------------------------------------- |
| `pnpm dev`             | servidor local                        |
| `pnpm build`           | build de produção                     |
| `pnpm start`           | sobe o build de produção              |
| `pnpm lint`            | ESLint                                |
| `pnpm typecheck`       | checagem de tipos (`tsc --noEmit`)    |
| `pnpm test`            | testes (Vitest)                       |
| `pnpm test:watch`      | testes em modo watch                  |
| `pnpm format`          | formata o código com Prettier         |
| `pnpm format:check`    | confere a formatação sem alterar nada |
| `pnpm db:generate`     | gera migração a partir do schema      |
| `pnpm db:migrate`      | aplica as migrações pendentes         |
| `pnpm db:studio`       | abre o Drizzle Studio                 |
| `pnpm user:create`     | cria um usuário (pede os dados)       |
| `pnpm categories:seed` | cria as categorias padrão que faltam  |

## Banco de dados

Postgres no [Neon](https://neon.tech) com [Drizzle ORM](https://orm.drizzle.team). O schema fica em `src/lib/db/schema/` e as migrações versionadas em `drizzle/`.

**Branches do Neon:**

- `dev`: desenvolvimento local **e** previews da Vercel. Use as connection strings dela no `.env.local`.
- `main`: só Production. Nunca aponte o ambiente local para ela.

**Variáveis** (no padrão da integração Neon + Vercel):

- `DATABASE_URL`: conexão **com pooler**, usada pelo app.
- `DATABASE_URL_UNPOOLED`: conexão **direta**, usada só pelo drizzle-kit (`db:generate`, `db:migrate`, `db:studio`).

**Fluxo de migrações:** altere o schema, rode `pnpm db:generate`, revise o SQL gerado em `drizzle/` e aplique com `pnpm db:migrate`. Não use `drizzle-kit push` e nunca edite uma migração que já foi mergeada.

Para conferir a conexão, com o `pnpm dev` rodando: `GET /api/health` responde `{ "ok": true }`.

## Autenticação

[Better Auth](https://www.better-auth.com) com e-mail e senha, sessão de 60 dias. **Não há cadastro público**: crie seu usuário pelo terminal.

```bash
pnpm db:migrate     # cria as tabelas de autenticação na branch `dev`
pnpm user:create    # pede nome, e-mail e senha; usa o .env.local
```

O `user:create` também cria as categorias padrão do usuário. Para quem já existia antes delas, rode `pnpm categories:seed` (idempotente: só cria as que faltam).

O `.env.local` precisa de `BETTER_AUTH_SECRET` e `BETTER_AUTH_URL=http://localhost:3000`. Para criar o usuário em Production, veja [`docs/DEPLOY.md`](docs/DEPLOY.md#criando-o-usuário-em-production).

Todas as rotas exigem login, exceto `/login`, `/api/auth/*`, `/api/transactions/apple-pay`, `/api/cron/*`, `/api/health` e os arquivos do PWA (lista em `src/lib/auth-routes.ts`).

## Deploy

Vercel com deploy contínuo (merge na `main` → Production; PRs → Preview), funções em `gru1` (São Paulo) e migrações aplicadas no build. Configuração, variáveis por ambiente e checklist em [`docs/DEPLOY.md`](docs/DEPLOY.md).
