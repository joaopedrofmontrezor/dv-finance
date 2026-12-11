# Deploy (Vercel + Neon)

O app roda na Vercel com deploy contínuo: cada merge na `main` gera um deploy de Production, e cada push em branch com PR gera um deploy de Preview. O banco é o Postgres do Neon, em São Paulo.

| Ambiente na Vercel | Quando roda                         | Branch do Neon | URL                                  |
| ------------------ | ----------------------------------- | -------------- | ------------------------------------ |
| Production         | merge/push na `main`                | `main`         | `https://<app>.vercel.app`           |
| Preview            | push em qualquer outra branch (PRs) | `dev`          | URL do deploy ou da branch           |
| Development        | `vercel env pull` / `vercel dev`    | `dev`          | `http://localhost:3000`              |

## O que fica no repositório

**`vercel.json`**

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["gru1"],
  "fluid": true,
  "buildCommand": "pnpm db:migrate && pnpm build"
}
```

- `regions: ["gru1"]`: as funções rodam em São Paulo, junto do banco (`aws-sa-east-1`). Sem isso, a Vercel usa `iad1` (Washington), e cada consulta atravessaria o continente.
- `fluid: true`: Fluid compute explícito (já é o padrão em projetos novos).
- `buildCommand`: aplica as migrações antes do `next build` (ver [Migrações](#migrações)). Ele substitui o Build Command do painel, que deve ficar no padrão.

**`src/lib/db/index.ts`** chama `attachDatabasePool(pool)` (`@vercel/functions`). Com Fluid compute, a mesma instância atende várias requisições e pode ser suspensa entre elas; isso faz a Vercel fechar as conexões ociosas do `Pool` antes de suspender, em vez de deixá-las penduradas no Neon. Fora da Vercel a função não faz nada.

**Node e pnpm:** `engines.node: "24.x"` define o Node da Vercel; `packageManager: "pnpm@12.28.0"` define o pnpm, desde que o Corepack esteja ligado (ver [pnpm e Corepack](#pnpm-e-corepack)).

## Primeira configuração: ordem dos passos

A ordem importa: **nenhum deploy pode rodar o `db:migrate` antes de as variáveis do ambiente existirem**, senão o build falha (`DATABASE_URL_UNPOOLED não definida`).

O truque é importar o projeto na Vercel **enquanto a `main` ainda não tem o `vercel.json`**: o deploy inicial roda só o `next build` padrão, sem migração.

1. **Neon: pegue as connection strings.** No console do Neon, para cada branch (`main` e `dev`), em _Connect_, copie as duas versões: **com pooler** (host com `-pooler`) → `DATABASE_URL`, e **direta** (sem `-pooler`) → `DATABASE_URL_UNPOOLED`.
2. **Gere os segredos** (ver [Gerando os segredos](#gerando-os-segredos)): um par `BETTER_AUTH_SECRET` + `CRON_SECRET` para Production e outro para Preview/Development.
3. **Ainda sem dar push nesta branch** (a da #3), importe o repositório na Vercel: _Add New… → Project_ → `dv-finance`.
   - Framework: Next.js (detectado). Root Directory: `./`. Não altere Build/Install Command.
   - Em _Environment Variables_ da tela de importação, cadastre **só** `ENABLE_EXPERIMENTAL_COREPACK` = `1`. As variáveis dessa tela valem para todos os ambientes; as outras precisam de valores diferentes por ambiente e entram no passo 4.
   - Clique em _Deploy_. Esse primeiro deploy de Production usa a `main` atual (sem `vercel.json`): roda `next build`, não toca no banco e sobe em `iad1`. Ele pode ficar sem banco (`/api/health` → 503); tudo bem, será substituído no passo 7.
4. **Cadastre as variáveis por ambiente** em _Settings → Environment Variables_ (tabela em [Variáveis de ambiente](#variáveis-de-ambiente)). Ao adicionar cada uma, marque só os ambientes certos.
5. **Confira as configurações do projeto:**
   - _Settings → Functions_: Fluid compute ativado.
   - _Settings → Build and Deployment_: Node.js 24.x (vem do `engines`; o painel pode mostrar outra versão, mas o `package.json` prevalece).
   - _Settings → Environment Variables_: acesso às _System Environment Variables_ ligado (é o padrão; a #4 usa `VERCEL_URL`/`VERCEL_BRANCH_URL`, e desligar isso também desliga o Skew Protection).
6. **Agora dê push nesta branch e abra o PR.** A Vercel cria um deploy de Preview, que roda `db:migrate` na branch `dev` do Neon. Confira no log do build:
   - a linha do `pnpm install` termina com `using pnpm v12.28.0`;
   - o `drizzle-kit migrate` aplicou as migrações (ou não havia nada pendente);
   - abra a URL do preview + `/api/health` → `{ "ok": true }` (o preview exige login na Vercel, por causa do Deployment Protection).
7. **Faça o merge.** A Vercel cria o deploy de Production, que roda `db:migrate` na branch `main` do Neon. Confira os [critérios de aceite](#critérios-de-aceite).

A partir daí o fluxo é automático: push em branch → Preview; merge na `main` → Production.

## Variáveis de ambiente

| Variável                       | Production                                    | Preview                                | Development             |
| ------------------------------ | --------------------------------------------- | -------------------------------------- | ----------------------- |
| `DATABASE_URL`                 | Neon `main`, com pooler                       | Neon `dev`, com pooler                 | Neon `dev`, com pooler  |
| `DATABASE_URL_UNPOOLED`        | Neon `main`, direta                           | Neon `dev`, direta                     | Neon `dev`, direta      |
| `BETTER_AUTH_SECRET`           | segredo de Production                         | segredo de Preview/Dev                 | segredo de Preview/Dev  |
| `BETTER_AUTH_URL`              | `https://<app>.vercel.app`                    | não cadastrar (definido na #4, abaixo) | `http://localhost:3000` |
| `CRON_SECRET`                  | segredo de Production                         | segredo de Preview/Dev                 | segredo de Preview/Dev  |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`                                           | `1`                                    | `1`                     |

- **Marque "Sensitive"** em `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET` e `CRON_SECRET` (Production e Preview): o valor deixa de ser exibido no painel depois de salvo.
- As variáveis valem a partir do **próximo** deploy. Se mudar alguma, faça _Redeploy_ do deploy atual.
- O Vercel Cron só chama Production; o `CRON_SECRET` de Preview serve para testar `/api/cron/*` à mão.
- Nada disso vai para o repositório. O `.env.example` lista as variáveis sem valores; o `.env.local` (Neon `dev`) nunca é commitado.

### Gerando os segredos

No Git Bash (ou em qualquer terminal com Node):

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

(O Git for Windows também traz o `openssl`: `openssl rand -base64 32` funciona igual, mas gera `+`, `/` e `=`; o `base64url` evita esses caracteres em cabeçalhos e URLs.)

Rode o comando **quatro vezes**:

| Segredo              | Production | Preview/Development |
| -------------------- | ---------- | ------------------- |
| `BETTER_AUTH_SECRET` | valor 1    | valor 2             |
| `CRON_SECRET`        | valor 3    | valor 4             |

Os valores de Production não podem ser reaproveitados em outro lugar: quem tem o segredo de Preview (ou o seu `.env.local`) não consegue forjar sessões nem chamar o cron de Production. No `.env.local`, use os de Preview/Development.

## Migrações

O build de **todos** os ambientes roda `pnpm db:migrate && pnpm build`:

- O `drizzle-kit migrate` usa o `DATABASE_URL_UNPOOLED` do ambiente: Production migra a `main` do Neon; Preview migra a `dev`.
- **Se a migração falhar, o deploy falha** e o deploy anterior continua no ar.
- **Se a migração passar e o `next build` falhar**, o banco fica uma migração à frente do código que está no ar. Por isso, escreva migrações compatíveis com o código anterior: primeiro adicionar (coluna nova nullable ou com default), depois usar, e só remover em um PR seguinte.
- Previews migram a `dev`, que também é o banco local. Uma migração de PR aberto fica aplicada na `dev` antes do merge. Evite dar push em dois PRs com migração ao mesmo tempo.
- Nunca `drizzle-kit push`, e nunca editar migração já mergeada (ver README).

### Migração órfã na `dev` (PR abandonado)

Se um PR com migração for fechado sem merge, a `dev` fica com uma migração que não existe na `main`. As próximas migrações podem falhar ou gerar um schema diferente do de Production. Para voltar a `dev` ao estado da `main`:

1. No console do Neon: _Branches_ → `dev` → **Reset from parent** (no menu ⋮ ou no painel _Branch_). Pela CLI: `neon branches reset dev --parent`.
   - **Dados e schema da `dev` são substituídos pelos da `main`**, inclusive a tabela de controle do Drizzle. Tudo o que só existia na `dev` se perde.
   - **Atenção:** a `dev` passa a ter uma cópia dos **dados reais de Production** (suas transações). Ela continua sendo usada no local e nas previews; trate o `.env.local` com o mesmo cuidado.
   - As connection strings não mudam; conexões abertas caem durante o reset e voltam depois.
   - O reset é bloqueado se a `dev` tiver branches filhas; o console oferece apagá-las.
2. No local, com o `.env.local` apontando para a `dev`:

   ```bash
   git checkout main && git pull
   pnpm db:migrate
   ```

   Deve terminar sem migrações pendentes: a `main` do Neon já tinha todas as migrações da `main` do Git. Se aplicar alguma, Production está atrasada; investigue antes de seguir.

3. Se houver **outros PRs abertos com migração**, elas sumiram da `dev` com o reset. Reaplique fazendo _Redeploy_ do preview desses PRs (ou `pnpm db:migrate` com a branch deles em checkout).

## Região `gru1`

O banco está em `aws-sa-east-1` (São Paulo) e as funções em `gru1` (São Paulo), definido no `vercel.json`. Para conferir depois de cada deploy importante: _Deployments_ → deploy → _Deployment Summary_ → **Functions**: a região deve ser `gru1` (e não `iad1`).

## pnpm e Corepack

- Sem Corepack, a Vercel escolhe o pnpm pelo `lockfileVersion` do `pnpm-lock.yaml`: o nosso é `9.0`, que vira pnpm 9 ou 10, diferente do `pnpm@12.28.0` usado no local e no CI.
- O jeito oficial de fixar a versão é o Corepack: com `ENABLE_EXPERIMENTAL_COREPACK=1` no projeto, a Vercel usa o campo `packageManager` do `package.json`. A Vercel não oferece outra opção (sobrescrever o Install Command continua usando a versão do lockfile).
- A documentação da Vercel ainda marca o Corepack como experimental. O Node 24 ainda traz o Corepack (o Node deixou de incluí-lo a partir da versão 25). **Ao trocar o `engines.node` para 26+, confira de novo** se o build continua usando o pnpm certo.
- Para conferir: no log do build, o `pnpm install` termina com `Done in …s using pnpm v12.28.0`.
- Se o install falhar com `Cannot find matching keyid`, veja o erro "Corepack cannot find matching keyid" na documentação da Vercel.

## Better Auth nas previews (configurado na #4)

Nas previews, cada deploy tem uma URL diferente, então não dá para fixar `BETTER_AUTH_URL`. A direção decidida (SPEC §2, §9, §11):

- a URL base vem das variáveis de sistema da Vercel: `VERCEL_BRANCH_URL` (estável por branch) ou `VERCEL_URL` (por deploy);
- e/ou os domínios de preview **deste projeto** (`dv-finance-*-<time>.vercel.app`, `dv-finance-git-*-<time>.vercel.app`) entram em `trustedOrigins`;
- **nunca** liberar `*.vercel.app` inteiro, porque qualquer projeto de qualquer pessoa usa esse domínio.

Em Production, `BETTER_AUTH_URL` é a URL fixa de produção (tabela acima).

## Critérios de aceite

- [ ] Merge na `main` gera um deploy de Production automático (_Deployments_ mostra o commit do merge, ambiente Production).
- [ ] `https://<app>.vercel.app/api/health` retorna `{ "ok": true }`.
- [ ] As funções rodam em `gru1` (Deployment Summary → Functions).
- [ ] Fluid compute ativo (_Settings → Functions_).
- [ ] O log do build mostra `using pnpm v12.28.0` e a etapa do `drizzle-kit migrate`.

## Problemas comuns

| Sintoma                                              | Causa provável                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Build falha com `DATABASE_URL_UNPOOLED não definida` | Variável não cadastrada **naquele ambiente** (Production ou Preview).                |
| `/api/health` → 503 `{ "ok": false }`                | `DATABASE_URL` errada ou ausente. Veja _Logs_ do deploy (linha `[health]`).          |
| Funções em `iad1`                                    | Deploy anterior ao `vercel.json` (ex.: o deploy inicial da importação). Faça um novo. |
| Build usa pnpm 9/10                                  | `ENABLE_EXPERIMENTAL_COREPACK` ausente naquele ambiente.                             |
