<div align="center">

<img src="docs/images/banner.png" alt="DV Finance: telas de Início, Extrato, Relatórios e Metas no iPhone" width="100%" />

[![CI](https://github.com/joaopedrofmontrezor/dv-finance/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/joaopedrofmontrezor/dv-finance/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Postgres no Neon](https://img.shields.io/badge/Postgres-Neon-00e599?logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/deploy-Vercel-000?logo=vercel)
![PWA](https://img.shields.io/badge/PWA-iPhone-5a0fc8?logo=pwa)

</div>

**DV Finance** é um app pessoal de finanças, instalado no iPhone como PWA. Nasceu de um problema bem comum: esquecer de anotar os gastos.

A diferença está no registro: **as compras feitas com Apple Pay entram sozinhas**. Uma automação do app Atalhos dispara quando o iPhone encosta na maquininha e manda valor, estabelecimento e cartão para a API. Segundos depois a compra já está no extrato, com a categoria sugerida a partir das compras anteriores no mesmo lugar, e o iPhone mostra uma notificação de confirmação.

<details>
<summary><strong>Sumário</strong></summary>

- [Funcionalidades](#funcionalidades)
- [Telas](#telas)
- [Como funciona o registro automático](#como-funciona-o-registro-automático)
- [Stack](#stack)
- [Arquitetura](#arquitetura)
- [Modelo de dados](#modelo-de-dados)
- [Rodando localmente](#rodando-localmente)
- [Comandos](#comandos)
- [API do Apple Pay](#api-do-apple-pay)
- [Regras de negócio](#regras-de-negócio)
- [Testes e CI](#testes-e-ci)
- [Deploy](#deploy)
- [Segurança](#segurança)
- [Como o projeto é tocado](#como-o-projeto-é-tocado)
- [Documentação](#documentação)

</details>

## Funcionalidades

- **Registro automático via Apple Pay**, com o app Atalhos do iOS chamando a API.
- **Categorização automática**: histórico do estabelecimento, dica do prefixo da adquirente (`IFD*` → Alimentação) e regras por palavra-chave.
- **Caixa "A categorizar"** para o que a categorização não resolveu.
- **Entradas e saídas**, gastos fixos e variáveis, e **lançamentos recorrentes** (semanais, mensais ou anuais) gerados por um cron diário.
- **Extrato** por dia, semana, mês, ano ou período livre, com filtros e busca que ignora acentos.
- **Relatórios**: calendário de gastos, gráfico de entradas x saídas e relatório mensal por categoria, comparado com o mês anterior.
- **Metas** de gasto por categoria, com estados ok, atenção (a partir de 80%) e estourou. A notificação do Atalho avisa quando a compra deixa a meta em atenção.
- **Botão de olho** que esconde todos os valores, inclusive nos gráficos. A escolha fica num cookie, então a página já chega com os valores ocultos.
- **Tema claro e escuro** seguindo o sistema, e layout pensado para 390 px com as safe areas do iPhone.
- **Instalável como app** (PWA) com tela offline. O service worker nunca guarda dados financeiros em cache.

## Telas

> As capturas usam um usuário de demonstração com dados fictícios. Elas acompanham o tema do seu GitHub: troque entre claro e escuro para ver as duas versões.

<table>
  <tr>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/inicio-dark.png" />
        <img src="docs/images/telas/inicio-light.png" alt="Tela Início" width="240" />
      </picture>
      <br /><strong>Início</strong><br /><sub>Saldo do mês, comparação com o mês anterior, metas em atenção e top categorias</sub>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/extrato-dark.png" />
        <img src="docs/images/telas/extrato-light.png" alt="Tela Extrato" width="240" />
      </picture>
      <br /><strong>Extrato</strong><br /><sub>Período navegável, busca, filtros e lista agrupada por dia</sub>
    </td>
    <td align="center" width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/novo-lancamento-dark.png" />
        <img src="docs/images/telas/novo-lancamento-light.png" alt="Drawer de novo lançamento" width="240" />
      </picture>
      <br /><strong>Novo lançamento</strong><br /><sub>Valor com foco, grade de categorias e Salvar sempre visível com o teclado aberto</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/relatorios-calendario-dark.png" />
        <img src="docs/images/telas/relatorios-calendario-light.png" alt="Relatório: calendário de gastos" width="240" />
      </picture>
      <br /><strong>Calendário</strong><br /><sub>Gasto de cada dia, com a cor mais forte nos dias mais caros</sub>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/relatorios-entradas-saidas-dark.png" />
        <img src="docs/images/telas/relatorios-entradas-saidas-light.png" alt="Relatório: entradas x saídas" width="240" />
      </picture>
      <br /><strong>Entradas x Saídas</strong><br /><sub>Barras por mês ou por dia, com a linha do saldo</sub>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/relatorios-mensal-dark.png" />
        <img src="docs/images/telas/relatorios-mensal-light.png" alt="Relatório mensal por categoria" width="240" />
      </picture>
      <br /><strong>Relatório mensal</strong><br /><sub>Fixos x variáveis, gastos por categoria e maior aumento</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/metas-dark.png" />
        <img src="docs/images/telas/metas-light.png" alt="Tela Metas" width="240" />
      </picture>
      <br /><strong>Metas</strong><br /><sub>Limite por categoria, quanto resta e média diária disponível</sub>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/a-categorizar-dark.png" />
        <img src="docs/images/telas/a-categorizar-light.png" alt="Caixa A categorizar" width="240" />
      </picture>
      <br /><strong>A categorizar</strong><br /><sub>Compras que a categorização automática não resolveu</sub>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/ajustes-atalho-dark.png" />
        <img src="docs/images/telas/ajustes-atalho-light.png" alt="Ajustes: Atalho do iPhone" width="240" />
      </picture>
      <br /><strong>Atalho do iPhone</strong><br /><sub>URL do endpoint, passo a passo e último registro recebido</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/ajustes-recorrentes-dark.png" />
        <img src="docs/images/telas/ajustes-recorrentes-light.png" alt="Ajustes: Recorrentes" width="240" />
      </picture>
      <br /><strong>Recorrentes</strong><br /><sub>Salário, aluguel e assinaturas lançados no dia certo</sub>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/ajustes-categorias-dark.png" />
        <img src="docs/images/telas/ajustes-categorias-light.png" alt="Ajustes: Categorias" width="240" />
      </picture>
      <br /><strong>Categorias</strong><br /><sub>20 categorias padrão, editáveis, com ícone e cor</sub>
    </td>
    <td align="center">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/images/telas/valores-ocultos-dark.png" />
        <img src="docs/images/telas/valores-ocultos-light.png" alt="Valores ocultos pelo botão de olho" width="240" />
      </picture>
      <br /><strong>Valores ocultos</strong><br /><sub>Um toque no olho e todos os valores viram <code>R$ ••••</code></sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/images/temas.png" alt="Tela Início no tema claro e no tema escuro" width="600" />
</p>

## Como funciona o registro automático

```mermaid
sequenceDiagram
    autonumber
    actor U as Você
    participant W as iPhone (Carteira)
    participant S as Atalhos (automação)
    participant A as API do DV Finance
    participant DB as Postgres (Neon)

    U->>W: Paga com Apple Pay
    W->>S: Gatilho "Carteira" com valor, estabelecimento e cartão
    S->>A: POST /api/transactions/apple-pay<br/>Authorization: Bearer dvf_…
    A->>A: Valida o token (SHA-256) e o corpo (Zod)
    A->>A: Converte o valor para centavos e normaliza o estabelecimento
    A->>DB: Já existe a mesma compra nos últimos 3 min?
    A->>DB: Sugere a categoria pelo histórico e insere o lançamento
    A->>DB: Busca a meta da categoria
    A-->>S: 201 { message: "✅ R$ 25,90 · Padaria · Alimentação" }
    S-->>U: Notificação com a mensagem
```

O passo a passo para montar a automação no iPhone está em [`docs/ATALHO-IOS.md`](docs/ATALHO-IOS.md), e também dentro do app, em **Ajustes → Atalho do iPhone**.

## Stack

| Camada          | Escolha                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Runtime         | Node.js 24 LTS (`engines.node: "24.x"`)                                                                                        |
| Framework       | [Next.js 16](https://nextjs.org) (App Router, Turbopack, Cache Components) + React 19 + TypeScript strict                      |
| UI              | Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com), [lucide-react](https://lucide.dev), [sonner](https://sonner.emilkowal.ski) |
| Gráficos        | [Recharts](https://recharts.org), pelos componentes de chart do shadcn/ui                                                      |
| Banco           | Postgres no [Neon](https://neon.tech), em São Paulo (`aws-sa-east-1`)                                                          |
| ORM e migrações | [Drizzle ORM](https://orm.drizzle.team) + drizzle-kit, com migrações versionadas                                               |
| Autenticação    | [Better Auth](https://www.better-auth.com) (e-mail e senha, sessão de 60 dias, rate limit no banco)                            |
| Validação       | [Zod](https://zod.dev)                                                                                                         |
| Datas           | date-fns + @date-fns/tz, fuso `America/Sao_Paulo`                                                                              |
| PWA             | Web App Manifest + service worker escrito à mão (`public/sw.js`)                                                               |
| Testes          | [Vitest](https://vitest.dev)                                                                                                   |
| Deploy          | [Vercel](https://vercel.com) (região `gru1`), Vercel Cron e GitHub Actions                                                     |
| Pacotes         | pnpm (versão fixada em `packageManager`)                                                                                       |

## Arquitetura

```mermaid
flowchart LR
    subgraph iPhone
        PWA[PWA no Safari]
        SC[Atalhos]
    end
    subgraph Vercel["Vercel (gru1)"]
        RSC[Server Components<br/>+ Server Actions]
        API["Route handlers<br/>/api/transactions/apple-pay<br/>/api/auth/*"]
        CRON["/api/cron/recurring"]
    end
    VC["Vercel Cron<br/>03:00 em SP"] --> CRON
    PWA -->|sessão Better Auth| RSC
    SC -->|Bearer token| API
    RSC --> DB[(Postgres<br/>Neon sa-east-1)]
    API --> DB
    CRON --> DB
```

Algumas convenções seguidas no código todo:

- **Server Components por padrão.** `"use client"` só aparece onde há interação.
- **Mutações da interface** são Server Actions em `src/features/<feature>/actions.ts`, sempre validadas com Zod. **Leituras** ficam em `queries.ts`.
- **Route handlers** só existem para quem chama de fora do app: autenticação, Apple Pay, cron e health check.
- **O usuário vem sempre da sessão** (`requireUser()`) ou do token de API, nunca do cliente, e toda query filtra por `user_id`. O app tem um único usuário hoje, mas o modelo já está pronto para mais.
- **Dinheiro é inteiro, em centavos**, e aparece na tela sempre pelo componente `<Money>`, que respeita o botão de olho.

```text
src/
├── app/
│   ├── (auth)/login/          # tela de login
│   ├── (app)/                 # rotas autenticadas: início, extrato, relatórios, metas, ajustes
│   └── api/                   # auth, apple-pay, cron e health
├── components/
│   ├── app-shell/             # cabeçalho, barra inferior, botão de olho
│   └── ui/                    # componentes do shadcn/ui
├── features/                  # uma pasta por domínio: actions, queries, schemas, componentes
│   ├── transactions/  categories/  categorization/  recurring/
│   ├── budgets/  reports/  api-tokens/  shortcut/  auth/
└── lib/
    ├── db/                    # conexão e schema do Drizzle
    ├── money.ts  dates.ts  merchant.ts
    └── auth.ts  session.ts  service-worker.ts
drizzle/                       # migrações SQL versionadas
scripts/                       # criação de usuário, troca de senha, seed de categorias
docs/                          # especificação, deploy e guia do Atalho
```

## Modelo de dados

```mermaid
erDiagram
    user ||--o{ categories : tem
    user ||--o{ transactions : tem
    user ||--o{ recurring_rules : tem
    user ||--o{ budgets : tem
    user ||--o{ api_tokens : tem
    categories ||--o{ transactions : classifica
    categories ||--o| budgets : "tem meta"
    recurring_rules ||--o{ transactions : gera

    transactions {
        uuid id
        text type "income | expense"
        int amount_cents "sempre > 0"
        text nature "fixed | variable"
        text source "manual | apple_pay | recurring"
        timestamptz occurred_at
        text merchant_normalized
        text recurrence_key "único: idempotência"
    }
    categories {
        uuid id
        text name
        text type
        text icon "nome do ícone lucide"
        text color "token da paleta"
        text key "slug das padrão"
        timestamptz archived_at
    }
    recurring_rules {
        uuid id
        text frequency "weekly | monthly | yearly"
        date start_date
        date last_generated_on
        bool active
    }
    budgets {
        uuid id
        int limit_cents
    }
    api_tokens {
        uuid id
        text token_hash "SHA-256"
        text prefix
        timestamptz revoked_at
    }
```

As tabelas de autenticação (`user`, `session`, `account`, `verification`, `rate_limit`) vêm do Better Auth. A descrição completa de cada coluna está na [SPEC §4](docs/SPEC.md#4-modelo-de-dados).

## Rodando localmente

### Pré-requisitos

- Node.js 24 LTS (versões mais novas costumam funcionar; a referência é a 24)
- pnpm: `corepack enable` usa a versão fixada no `package.json`
- Um projeto no [Neon](https://neon.tech) com duas branches: `main` (só Production) e `dev` (desenvolvimento e previews)

### Passo a passo

```bash
pnpm install
cp .env.example .env.local     # preencha com as connection strings da branch `dev`
pnpm db:migrate                # cria as tabelas na branch `dev`
pnpm user:create               # pede nome, e-mail e senha e cria as categorias padrão
pnpm dev                       # http://localhost:3000
```

Não há cadastro público: o usuário é criado pelo terminal. Para conferir a conexão com o banco, `GET /api/health` responde `{ "ok": true }`.

### Variáveis de ambiente

| Variável                     | Uso                                                                                                |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`               | Connection string do Neon **com pooler**, usada pelo app                                           |
| `DATABASE_URL_UNPOOLED`      | Connection string **direta**, usada só pelo drizzle-kit (`db:generate`, `db:migrate`, `db:studio`) |
| `BETTER_AUTH_SECRET`         | Segredo do Better Auth (`openssl rand -base64 32`)                                                 |
| `BETTER_AUTH_URL`            | URL base do app (`http://localhost:3000` localmente). Nas previews da Vercel vem da URL dinâmica   |
| `CRON_SECRET`                | Protege `/api/cron/*`; a Vercel envia `Authorization: Bearer <CRON_SECRET>`                        |
| `HEALTHCHECKS_RECURRING_URL` | URL de ping do alerta dos recorrentes (Healthchecks.io); opcional, só em Production                |
| `HEALTHCHECKS_APPLE_PAY_URL` | O mesmo, para o Apple Pay                                                                          |

> Nunca aponte o ambiente local para a branch `main` do Neon. Ela é só de Production.

### Migrações

Altere o schema em `src/lib/db/schema/`, rode `pnpm db:generate`, revise o SQL gerado em `drizzle/` e aplique com `pnpm db:migrate`. O projeto não usa `drizzle-kit push`, e uma migração que já foi mergeada nunca é editada.

## Comandos

| Comando                | Uso                                                                       |
| ---------------------- | ------------------------------------------------------------------------- |
| `pnpm dev`             | servidor local                                                            |
| `pnpm build`           | build de produção                                                         |
| `pnpm start`           | sobe o build de produção                                                  |
| `pnpm lint`            | ESLint                                                                    |
| `pnpm typecheck`       | `next typegen` + `tsc --noEmit`                                           |
| `pnpm test`            | testes (Vitest)                                                           |
| `pnpm test:watch`      | testes em modo watch                                                      |
| `pnpm test:db`         | testes de integração com um Postgres local (Docker)                       |
| `pnpm format`          | formata o código com Prettier                                             |
| `pnpm format:check`    | confere a formatação sem alterar nada                                     |
| `pnpm db:generate`     | gera migração a partir do schema                                          |
| `pnpm db:migrate`      | aplica as migrações pendentes                                             |
| `pnpm db:studio`       | abre o Drizzle Studio                                                     |
| `pnpm user:create`     | cria um usuário e as categorias padrão dele                               |
| `pnpm user:password`   | troca a senha de um usuário e encerra as sessões dele                     |
| `pnpm categories:seed` | cria as categorias padrão que faltam para todos os usuários (idempotente) |

Os scripts de usuário e de categorias aceitam `--env-file` para rodar contra outro banco (Production, por exemplo). Veja [`docs/DEPLOY.md`](docs/DEPLOY.md#criando-o-usuário-em-production).

## API do Apple Pay

`POST /api/transactions/apple-pay`, autenticado por um token pessoal gerado em **Ajustes → Tokens de API**.

```bash
curl -s -X POST http://localhost:3000/api/transactions/apple-pay \
  -H "Authorization: Bearer dvf_SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount": "R$ 25,90", "merchant": "Padaria São José", "card": "Nubank"}'
```

| Campo        | Obrigatório | Formato                                             |
| ------------ | ----------- | --------------------------------------------------- |
| `amount`     | sim         | string ou número: `"R$ 1.234,56"`, `"25.9"`, `10`   |
| `merchant`   | sim         | nome do estabelecimento, como vem da Carteira       |
| `card`       | não         | nome do cartão                                      |
| `occurredAt` | não         | ISO 8601 com fuso; o padrão é o momento do registro |

Toda resposta é JSON e traz uma `message` pronta para a notificação:

| Status | Quando                                                                 | Exemplo de `message`                                                                 |
| ------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `201`  | Registrado                                                             | `✅ R$ 25,90 · Padaria São José · Alimentação`                                       |
| `201`  | Registrado e a meta passou de 80%                                      | `✅ R$ 25,90 · Padaria São José · Alimentação`<br/>`⚠️ 85% da meta de Alimentação`   |
| `200`  | Mesma compra repetida em menos de 3 minutos (`"duplicate": true`)      | `ℹ️ Já registrado: R$ 25,90 · Padaria São José`                                      |
| `400`  | Valor ilegível, estorno, moeda estrangeira, data inválida ou no futuro | `🌎 Compra em moeda estrangeira não registrada: US$ 12.00. Lance manualmente em R$.` |
| `401`  | Token ausente, inválido ou revogado                                    | `🔒 Token inválido. Gere um novo em Ajustes.`                                        |

Detecção de duplicidade e inserção rodam numa transação com `pg_advisory_xact_lock`, então dois disparos simultâneos do Atalho viram um lançamento só. O contrato completo está na [SPEC §5.2](docs/SPEC.md#52-contrato-do-endpoint).

## Regras de negócio

**Dinheiro.** Sempre em centavos, como inteiro e positivo; o sentido vem do `type`. Nada de float. A conversão do texto do Apple Pay (`parseAmountToCents`) aceita `R$ 1.234,56`, `1,234.56` e `25.9`, e recusa estorno, moeda estrangeira e valores acima de R$ 100.000,00.

**Datas.** Tudo é calculado no fuso de São Paulo, inclusive no cron, que roda em UTC. A semana começa na segunda. Um lançamento manual de outro dia é gravado às 12:00, o que evita que ele mude de dia por causa do fuso.

**Categorização** (`suggestCategory`), nesta ordem:

1. A categoria da compra mais recente no mesmo estabelecimento normalizado. Quando você corrige uma, as próximas seguem a correção.
2. A dica do prefixo da adquirente (`IFD*` → Alimentação).
3. Regras por palavra inteira (`padaria`, `posto`, `farmacia`…), das mais específicas para as mais genéricas.
4. Se nada casar, a compra vai para **A categorizar**.

**Recorrentes.** O cron diário gera as ocorrências vencidas. A `recurrence_key` única (`<regra>:<data>`) garante que nada se repete, mesmo se o cron e a abertura do app rodarem juntos. Uma regra mensal no dia 31 cai no último dia dos meses mais curtos e volta ao 31 depois.

**Metas.** Estados ok (< 80%), atenção (80–99%) e estourou (≥ 100%). A média diária disponível divide o que resta pelos dias que faltam no mês, contando hoje.

## Testes e CI

São mais de mil casos de teste no Vitest, ao lado do código (`*.test.ts`). Eles cobrem a lógica pura: dinheiro, datas e períodos, normalização de estabelecimento, categorização, ocorrências dos recorrentes, rotas públicas, service worker e validação dos tokens.

```bash
pnpm test           # uma vez
pnpm test:watch     # em modo watch
```

Os testes de integração (`*.db.test.ts`) rodam contra um Postgres de verdade e cobrem o que depende do banco: isolamento entre usuários, compras simultâneas do Apple Pay, geração concorrente dos recorrentes, busca sem acento e índices únicos. Precisam do Docker:

```bash
docker compose up -d --wait   # sobe o Postgres de teste em 127.0.0.1:5433
pnpm test:db                  # recria o banco, aplica as migrações e testa
docker compose down           # para e remove o container
```

A suíte apaga o banco que usa, por isso só aceita um host local e um nome terminado em `_test`. Ela não lê o `.env.local`; para usar outro Postgres local, defina `TEST_DATABASE_URL` no shell.

O [GitHub Actions](.github/workflows/ci.yml) roda em todo PR e na `main`, nesta ordem: `lint`, `typecheck`, `test`, `test:db`, `format:check` e `build`. O check `CI` é obrigatório para mergear na `main`.

## Deploy

Deploy contínuo na Vercel: merge na `main` vai para Production (banco `main` do Neon) e cada PR ganha um Preview (banco `dev`). As migrações rodam no build (`pnpm db:migrate && pnpm build`), as funções ficam em `gru1`, perto do banco, e o Vercel Cron chama `/api/cron/recurring` todo dia às 03:00 de São Paulo.

Um [workflow diário](.github/workflows/backup.yml) guarda uma cópia criptografada do banco de Production fora do Neon, com as últimas 90 cópias.

Configuração inicial, variáveis por ambiente, criação do usuário em Production, alertas, backup e restauração, e problemas comuns estão em [`docs/DEPLOY.md`](docs/DEPLOY.md).

## Segurança

- **Tokens de API:** só o hash SHA-256 vai para o banco. O token aparece uma única vez, na criação, e pode ser revogado. Nem o token nem o cabeçalho `Authorization` são logados.
- **Isolamento por usuário:** o `user_id` vem sempre da sessão ou do token, e toda query filtra por ele.
- **Sem cadastro público:** usuários e senhas são geridos por script, e trocar a senha encerra todas as sessões.
- **Rate limit** de login guardado no banco, para valer em todas as instâncias da Vercel.
- **Previews:** só os domínios de preview do próprio projeto são confiáveis no Better Auth, nunca `*.vercel.app` inteiro.
- **Service worker:** só os assets estáticos (`/_next/static/*`) vão para o cache. Páginas, `/api` e Server Actions sempre vão à rede.
- **Backup:** criptografado com `age` antes de ser enviado; a chave privada não fica no GitHub nem no provedor.
- **Segredos:** nenhum `.env` é versionado, exceto o `.env.example`.

## Como o projeto é tocado

O trabalho segue o board do GitHub, **uma issue por vez**:

- Branch por issue: `<tipo>/<número>-<descrição>`, por exemplo `feat/16-endpoint-apple-pay` ou `fix/42-drawer-teclado-ios`.
- Commits no [Conventional Commits](https://www.conventionalcommits.org/pt-br/), com tipo em inglês e descrição em pt-BR: `feat(api): registra compras via Apple Pay (#16)`.
- Código em inglês e interface em pt-BR.
- Para um PR estar pronto: lint, typecheck, testes e build passando, migração gerada pelo drizzle-kit, tela conferida em 390 px nos dois temas e testes para toda lógica pura nova.

As regras completas estão em [`CLAUDE.md`](CLAUDE.md).

## Documentação

| Documento                                  | Conteúdo                                                                                        |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| [`docs/SPEC.md`](docs/SPEC.md)             | Especificação do produto: regras de domínio, modelo de dados, contrato da API, telas e decisões |
| [`docs/DEPLOY.md`](docs/DEPLOY.md)         | Vercel + Neon: primeira configuração, variáveis, migrações, cron, usuário em Production         |
| [`docs/ATALHO-IOS.md`](docs/ATALHO-IOS.md) | Guia para montar a automação do Apple Pay no app Atalhos                                        |
| [`CLAUDE.md`](CLAUDE.md)                   | Fluxo de trabalho, convenções de código e definição de pronto                                   |
