# DV Finance — instruções para o Claude Code

Antes de qualquer tarefa, leia `docs/SPEC.md`. Lá estão o produto, o modelo de dados e as regras de negócio. Este arquivo traz **como** trabalhamos.

## Idioma

- Converse comigo em **português do Brasil**.
- Código (variáveis, funções, arquivos, tabelas, colunas) em **inglês**.
- Textos da interface em **pt-BR**.
- Commits e PRs: tipo do Conventional Commits em inglês, descrição em pt-BR. Ex.: `feat(api): registra compras via Apple Pay (#16)`.

## Fluxo de trabalho (obrigatório)

Trabalhamos **uma issue por vez**, a partir do board do GitHub. **Você cria a branch e implementa. Eu faço commit, push, PR e merge.**

1. Confira se a árvore está limpa (`git status`). Se houver alterações pendentes, pare e me avise.
2. Atualize a main: `git checkout main && git pull`.
3. Leia a issue: `gh issue view <n> --comments`.
4. Releia as seções do `docs/SPEC.md` ligadas à issue e explore o código relevante.
5. Apresente um **plano curto**: abordagem, arquivos a criar/alterar, dependências novas, migrações e dúvidas. **Espere meu ok antes de escrever código.**
6. Crie a branch (padrão abaixo) e implemente **somente o escopo da issue**. Se encontrar algo fora do escopo, anote e sugira uma nova issue no final.
7. Rode os checks da "Definição de pronto".
8. Entregue no formato de "Entrega final".

### Padrão de branch

`<tipo>/<numero-da-issue>-<descricao-curta-em-kebab-case>`

- Tipos: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`. Use o tipo indicado pelas labels da issue.
- Descrição: até ~5 palavras, sem acentos.
- Exemplos: `chore/1-setup-nextjs`, `feat/16-endpoint-apple-pay`, `fix/31-parse-valor-milhar`.

### Banco de dados

Você pode rodar `pnpm db:migrate` e `pnpm categories:seed` na branch `dev` do Neon (a do `.env.local`) para testar. Nunca rode nada contra a `main`/produção.

### O que você NÃO faz

- `git add`, `git commit`, `git push`, `git merge`, `git rebase`, `git reset --hard`
- `gh pr create`, `gh pr merge`
- Commits ou alterações diretas na `main`
- Instalar dependência que não foi mencionada no plano aprovado

(O `.claude/settings.json` bloqueia os comandos de commit, push e PR.)

### Entrega final (formato)

```
## Resumo
O que foi feito, em poucos tópicos.

## Como testar
Passo a passo manual (incluindo migrações a rodar, variáveis novas, URLs).

## Commit
<mensagem no padrão Conventional Commits, com (#n)>
(Se fizer sentido mais de um commit, liste-os em ordem com os arquivos de cada um.)

## PR
Título: <mesmo padrão do commit>
Corpo:
<resumo + como testar>
Closes #<n>

## Fora do escopo / próximas issues sugeridas
(se houver)
```

## Comandos

| Comando | Uso |
|---|---|
| `pnpm dev` | servidor local |
| `pnpm build` | build de produção |
| `pnpm start` | sobe o build de produção |
| `pnpm lint` | ESLint |
| `pnpm typecheck` | `next typegen` + `tsc --noEmit` |
| `pnpm test` | Vitest |
| `pnpm test:watch` | Vitest em modo watch |
| `pnpm test:db` | testes de integração (`*.db.test.ts`) no Postgres local; antes, `docker compose up -d --wait` (para parar: `docker compose down`) |
| `pnpm format` | Prettier |
| `pnpm format:check` | Prettier sem alterar arquivos (só confere) |
| `pnpm db:generate` | gera migração a partir do schema |
| `pnpm db:migrate` | aplica migrações |
| `pnpm db:studio` | Drizzle Studio |
| `pnpm user:create` | cria um usuário (cadastro público é desabilitado) e as categorias padrão dele |
| `pnpm user:password` | troca a senha de um usuário e encerra as sessões dele (`--env-file`) |
| `pnpm categories:seed` | cria as categorias padrão que faltam para todos os usuários (idempotente; `--env-file`, `--yes`) |

(Os comandos vão sendo criados nas primeiras issues; mantenha esta tabela atualizada.)

## Definição de pronto

- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build` passam
- [ ] `pnpm test:db` passa, se a issue mexer em queries, actions ou schema (o CI roda sempre)
- [ ] Migrações geradas com `pnpm db:generate` e incluídas no diff (nunca editar migração já mergeada)
- [ ] Tela conferida em largura de celular (390 px), tema claro e escuro
- [ ] Textos da interface em pt-BR
- [ ] Nenhum segredo no código; `.env.example` atualizado se surgiu variável nova
- [ ] Testes para toda lógica pura nova (dinheiro, datas, normalização, categorização, recorrência)

## Convenções de código

- **Server Components por padrão**; `"use client"` só quando precisar de interatividade.
- **Mutações da interface** via Server Actions em `src/features/<feature>/actions.ts`, validadas com Zod.
- **Leituras** em `src/features/<feature>/queries.ts`.
- **Route handlers** só para quem chama de fora: `/api/auth/*`, `/api/transactions/apple-pay`, `/api/cron/*`, `/api/health`.
- **Usuário:** sempre obtido da sessão (`requireUser()`) ou do token de API. Nunca confiar em `userId` vindo do cliente. **Toda query filtra por `user_id`.**
- **Dinheiro:** sempre centavos (inteiro). Helpers em `src/lib/money.ts`. Exibir sempre com `<Money>`, que respeita o botão de olho.
- **Datas:** helpers em `src/lib/dates.ts`, fuso `America/Sao_Paulo`, semana começando na segunda.
- **UI:** componentes do shadcn/ui em `src/components/ui` (evite editar à mão); ícones `lucide-react`; toasts `sonner`.
- **Testes:** Vitest, arquivo `*.test.ts` ao lado do código testado. A suíte roda com `isolate: false` (#79): os arquivos compartilham workers e módulos, então um teste não pode deixar estado global ou de módulo alterado. Desfaça stubs e spies (`vi.unstubAllGlobals()`, `vi.restoreAllMocks()`), evite `vi.mock` quando não for necessário e prefira dependências injetadas, como o projeto já faz. Se um teste novo precisar de isolamento, explique o motivo no plano da issue.
- **Testes de integração:** `*.db.test.ts`, ao lado do código, com um Postgres de verdade (#76). Rodam à parte (`pnpm test:db`, `vitest.db.config.mts`), com `isolate: true`, um arquivo por vez e o banco limpo antes de cada teste. Use as fábricas de `src/test/db/fixtures.ts` e o `signInAs()` de `src/test/db/session.ts`. Query ou action nova que lê ou altera dados do usuário entra em `src/features/user-isolation.db.test.ts`.
- **Exceção do `vi.mock`:** permitido só na suíte de banco (`*.db.test.ts` e o setup dela, `src/test/db/setup.ts`), para `requireUser` e `next/cache`, que dependem da requisição do Next. O banco nunca é simulado. Nos `*.test.ts` normais, continua valendo a regra acima.
- **Next.js:** antes de usar qualquer API do Next, leia o guia correspondente em `node_modules/next/dist/docs/`, que acompanha a versão instalada. Essa versão pode ter mudanças incompatíveis com o que você já conhece. Respeite os avisos de depreciação.
- Quando houver dúvida sobre a API de uma biblioteca (Next.js, Better Auth, Drizzle, Serwist, shadcn/ui), **consulte a documentação atual** em vez de supor. As versões mudam.

## Estrutura de pastas

```
src/
  app/
    (auth)/login/
    (app)/                 # rotas autenticadas: /, extrato, relatorios, metas, ajustes
    api/
      auth/[...all]/
      transactions/apple-pay/
      cron/recurring/
      health/
  components/
    ui/                    # shadcn/ui
    ...                    # componentes compartilhados (Money, AppShell, BottomNav...)
  features/
    transactions/          # actions.ts, queries.ts, schemas.ts, components/
    categories/
    categorization/
    recurring/
    budgets/
    api-tokens/
    passkeys/              # login com Face ID (#75)
    reports/
  test/
    db/                    # apoio dos testes de integração (`*.db.test.ts`)
  lib/
    db/                    # index.ts (conexão), schema/
    auth.ts
    money.ts
    dates.ts
    merchant.ts
drizzle/                   # migrações
docs/
scripts/
```

## Segurança

- Tokens de API: só o hash (SHA-256) vai para o banco. Nunca logar tokens nem o cabeçalho `Authorization`.
- `.env*` nunca é commitado (exceto `.env.example`).
- O service worker não guarda em cache páginas dinâmicas nem `/api`.
- Logs de erro: `console.error("[feature] falha ao …", describeError(error))`, nunca o erro cru (a mensagem do Drizzle traz a consulta e os parâmetros). Nos scripts, `formatError(error)`. O lint recusa o erro cru.
