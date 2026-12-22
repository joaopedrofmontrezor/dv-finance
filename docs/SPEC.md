# DV Finance — Especificação do produto

> Documento de referência do projeto. O `CLAUDE.md` traz as regras de trabalho; este arquivo traz **o que** construir.

## 1. Visão geral

DV Finance é um app pessoal de finanças, instalado no iPhone como PWA. A ideia nasceu de uma dor simples: esquecer de anotar os gastos.

**Diferencial:** compras feitas com Apple Pay são registradas sozinhas. Uma automação do app **Atalhos** do iOS (gatilho "Carteira") dispara quando o iPhone é aproximado da maquininha e envia o **valor**, o **estabelecimento** e o **cartão** para a API do app. Segundos depois, o gasto aparece no extrato, com a **categoria preenchida automaticamente** a partir das compras anteriores no mesmo lugar. O Atalho mostra uma notificação confirmando o registro.

**Usuários:** no início, só o dono do app. O modelo de dados já nasce com `user_id` em todas as tabelas e todas as consultas filtram por usuário, para permitir mais pessoas no futuro sem migração dolorosa.

### Funcionalidades

- Registro automático de compras via Apple Pay (Atalhos → API)
- Entradas e saídas, gastos fixos e variáveis, lançamentos recorrentes
- Visão por dia, semana, mês, ano ou período personalizado
- Calendário de gastos por dia e gráfico de entradas x saídas
- Relatório mensal com gastos por categoria e comparação com o mês anterior
- Metas de limite de gasto por categoria
- Botão de olho para esconder os valores
- Instalável no iPhone como app (PWA)
- Login com Face ID / Touch ID (passkey), com a senha como alternativa

## 2. Stack

| Camada | Escolha |
|---|---|
| Runtime | Node.js **24 LTS** (`engines.node: "24.x"` no `package.json`), igual à produção na Vercel |
| Framework | Next.js (App Router) + TypeScript (strict) |
| Gerenciador de pacotes | pnpm, versão fixada em `packageManager` (`pnpm@12.28.0`) |
| UI | Tailwind CSS + shadcn/ui + lucide-react (ícones) + sonner (toasts) |
| Gráficos | Recharts (via componentes de chart do shadcn/ui) |
| Banco | Postgres no **Neon**, região `aws-sa-east-1` (São Paulo). Branch `main` = só Production; branch `dev` = desenvolvimento local **e** previews da Vercel |
| ORM / migrações | Drizzle ORM + drizzle-kit (migrações versionadas, nunca `push` em produção). Driver `@neondatabase/serverless` em modo que suporte transações (Pool/WebSocket) |
| Autenticação | Better Auth (e-mail + senha e passkey pelo plugin oficial `@better-auth/passkey`, adapter Drizzle) |
| Validação | Zod |
| Datas | date-fns + @date-fns/tz, locale pt-BR |
| PWA | Web App Manifest (`src/app/manifest.ts`) + service worker manual em `public/sw.js`, sem Serwist (ver abaixo) |
| Testes | Vitest; os de integração usam um Postgres 18 em container (`pnpm test:db`) |
| Deploy | Vercel (deploy automático da `main`; previews por PR) + Vercel Cron. Funções na região **`gru1`** (São Paulo), perto do banco (`"regions": ["gru1"]` no `vercel.json`) |

> Use sempre as versões estáveis atuais e consulte a documentação oficial quando houver dúvida sobre APIs. As bibliotecas mudam.

**Node local:** o desenvolvimento pode rodar em Node mais novo (hoje, 26). Se aparecer incompatibilidade, a referência é o Node 24 da produção.

**Service worker:** manual, em `public/sw.js`, sem Serwist (decidido na #7). O `@serwist/next` só funciona com webpack, e o suporte ao Turbopack (`@serwist/turbopack`) ainda é experimental e traria duas dependências (`@serwist/turbopack` e `esbuild`). Como só assets estáticos vão para o cache (§9), um arquivo pequeno, sem dependências e testado (`src/lib/service-worker.test.ts`) resolve: navegações vão sempre à rede e, sem conexão, mostram `public/offline.html`; só `/_next/static/*` usa cache-first; `/api`, dados RSC e Server Actions não são interceptados. Ao mudar o `sw.js` ou o `offline.html`, suba o `CACHE_VERSION`.

### Variáveis de ambiente

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Connection string do Neon **com pooler**, usada pelo app (`src/lib/db`): branch `dev` localmente e nas previews; branch `main` só em Production |
| `DATABASE_URL_UNPOOLED` | Connection string do Neon **direta** (sem pooler), da mesma branch, usada só pelo drizzle-kit (`db:generate`, `db:migrate`, `db:studio`). Segue o padrão da integração Neon + Vercel |
| `BETTER_AUTH_SECRET` | Segredo do Better Auth |
| `BETTER_AUTH_URL` | URL base do app (ex.: `http://localhost:3000`, `https://dv-finance.vercel.app`). Nas previews, usar a URL dinâmica da Vercel (`VERCEL_URL`) e/ou liberar os domínios de preview do projeto em `trustedOrigins` |
| `CRON_SECRET` | Protege `/api/cron/*` (a Vercel envia `Authorization: Bearer <CRON_SECRET>`) |
| `HEALTHCHECKS_RECURRING_URL` | URL de ping (secreta) do check dos recorrentes no Healthchecks.io. Opcional, só em Production; sem ela não há alerta |
| `HEALTHCHECKS_APPLE_PAY_URL` | O mesmo, para o check do Apple Pay |

## 3. Regras de domínio

### 3.1 Dinheiro
- Valores **sempre em centavos, como inteiro** (`amount_cents`). Nunca usar float para guardar ou somar dinheiro.
- `amount_cents` é **sempre positivo**; o sentido vem do `type` (`income` = entrada, `expense` = saída).
- Lançamento manual só exige valor > 0, sem teto. O limite de R$ 100.000,00 vale **só** para o Apple Pay (§5.4).
- Exibição com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`, sempre pelo componente `<Money>` (que respeita o botão de olho).

### 3.2 Datas e fuso horário
- Fuso de referência: **America/Sao_Paulo**.
- Persistir como `timestamptz`. Os limites de dia, semana, mês e ano são calculados no fuso de São Paulo.
- "Hoje" é sempre o dia em São Paulo, mesmo quando o código roda em UTC (Vercel, cron).
- A semana começa na **segunda-feira**.
- **Lançamento manual** informa só o dia: se for hoje, grava o momento atual; se for outro dia, grava 12:00 de São Paulo. Na edição, se o dia não mudou, o horário original fica (ex.: a hora de uma compra do Apple Pay).
- Toda lógica de período fica em `src/lib/dates.ts`, com testes.

### 3.3 Classificação dos lançamentos
- `type`: `income` | `expense`
- `nature` (só para `expense`): `fixed` | `variable`
  - Apple Pay → `variable` por padrão
  - Recorrente → `fixed` por padrão (editável)
- `source`: `manual` | `apple_pay` | `recurring`

## 4. Modelo de dados

Tabelas do Better Auth (`user`, `session`, `account`, `verification`, `rate_limit` e `passkey`, do plugin de passkey) são geradas pela CLI do Better Auth. O `user.id` é `text`. A `passkey` guarda só a chave pública da credencial (nunca um segredo), o `credential_id`, o contador do WebAuthn, o nome dado em Ajustes e o `created_at`. (ver #75)

### `categories`
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk → user | |
| name | text | gravado sem espaços nas pontas e nunca vazio (check no banco) |
| type | text | `income` \| `expense` (check no banco) |
| icon | text | nome do ícone lucide, em kebab-case (ex.: `shopping-cart`) |
| color | text | token da paleta do app (ex.: `orange`), não um código de cor; as classes de cada token ficam em `src/features/categories/colors.ts` |
| key | text null | slug estável das categorias padrão (ex.: `food`), usado pelas regras de categorização mesmo se o usuário renomear |
| archived_at | timestamptz null | categorias usadas não são excluídas, são arquivadas |
| created_at | timestamptz | |

Únicos:
- (`user_id`, `type`, `lower(name)`) entre as não arquivadas: o nome não se repete no mesmo tipo, ignorando maiúsculas.
- (`user_id`, `key`) quando `key` não é nulo, inclusive entre as arquivadas: é o que torna o seed das categorias padrão idempotente (§7).

### `transactions`
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk | |
| type | text | `income` \| `expense` |
| amount_cents | integer | > 0 |
| description | text | manual: digitada ou, se vazia, o nome da categoria (só é obrigatória sem categoria); Apple Pay: nome do estabelecimento. Até 100 caracteres, sem espaços nas pontas e nunca vazia (check no banco) |
| category_id | uuid null fk | null = "A categorizar" |
| nature | text null | `fixed` \| `variable`: obrigatório nas saídas e nulo nas entradas (check no banco) |
| occurred_at | timestamptz | |
| source | text | `manual` \| `apple_pay` \| `recurring` |
| merchant_raw | text null | nome como veio do Apple Pay |
| merchant_normalized | text null | ver §5.3; base da categorização |
| card_name | text null | cartão usado no Apple Pay |
| recurring_rule_id | uuid null fk | |
| recurrence_key | text null **unique** | `"<rule_id>:<yyyy-mm-dd>"`, garante idempotência |
| notes | text null | |
| created_at / updated_at | timestamptz | |

Índices: (`user_id`, `occurred_at` desc), (`user_id`, `merchant_normalized`, `occurred_at` desc), (`user_id`, `category_id`).

### `recurring_rules`
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk | |
| type, amount_cents, description, category_id, nature | | iguais a `transactions` |
| frequency | text | `weekly` \| `monthly` \| `yearly` |
| start_date | date | âncora: dia da semana (weekly), dia do mês (monthly) ou dia/mês (yearly) |
| end_date | date null | |
| last_generated_on | date null | data da última ocorrência já gerada |
| active | boolean | |
| created_at / updated_at | timestamptz | |

Regra mensal com dia 29–31 em mês mais curto cai no **último dia do mês** (e volta ao dia da âncora nos meses seguintes: 31/01 → 28/02 → 31/03). Regra anual em 29/02 cai em 28/02 fora dos anos bissextos.

### `recurring_runs`
| Coluna | Tipo | Notas |
|---|---|---|
| user_id | text pk fk → user | |
| ran_on | date | último dia (em São Paulo) em que a geração dos recorrentes rodou para o usuário |

Trava da geração ao abrir o app: um upsert atômico só "ganha" na primeira chamada do dia (§8).

### `budgets` (metas)
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk | |
| category_id | uuid fk | categoria de saída; único por usuário (`user_id`, `category_id`) |
| limit_cents | integer | limite mensal, > 0 (check no banco) |
| created_at / updated_at | timestamptz | |

Que a categoria é de saída, do mesmo usuário e ativa é conferido na action (o banco não cruza tabelas num check). A meta de uma categoria arquivada fica no banco, mas some da tela de Metas e da Início até a categoria ser desarquivada.

### `api_tokens`
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk | |
| name | text | ex.: "Atalho iPhone" |
| token_hash | text unique | SHA-256 do token; o token em si **nunca** é salvo |
| prefix | text | primeiros caracteres, só para identificar na lista |
| last_used_at | timestamptz null | |
| rate_limited_at | timestamptz null | início do bloqueio mais recente pelo rate limit (§5.2); Ajustes avisa por 7 dias |
| created_at | timestamptz | |
| revoked_at | timestamptz null | |

Formato do token: `dvf_` + 32 bytes aleatórios em base64url. É exibido **uma única vez**, na criação.

### `api_token_rate_limits`
| Coluna | Tipo | Notas |
|---|---|---|
| token_id | uuid pk fk → api_tokens | `on delete cascade` |
| window_start | timestamptz | início da janela atual do rate limit (§5.2) |
| count | integer | chamadas dentro da janela, > 0 (check no banco) |
| day_key | date null | dia (São Paulo) do contador diário; nulo nas linhas anteriores à #85 |
| day_count | integer | chamadas no dia `day_key`, ≥ 0 (check no banco), padrão 0 |

## 5. Registro automático via Apple Pay

### 5.1 Automação no iPhone (resumo)
1. App **Atalhos** → **Automação** → **+** → **Carteira**.
2. Escolher os cartões da Carteira e marcar **Executar Imediatamente** (sem confirmação). Tocar em **Seguinte** e escolher **Criar Novo Atalho**.
3. Ações:
   - **Obter Conteúdo do URL**: método `POST`, URL `https://<app>/api/transactions/apple-pay`, cabeçalho `Authorization: Bearer <token>`, **Pedir Corpo** em JSON com `amount` = Valor, `merchant` = Comerciante, `card` = Cartão ou Tíquete (variáveis da entrada do atalho).
   - **Obter Valor do Dicionário** `message` de **Conteúdos do URL**.
   - **Mostrar Notificação** com esse texto.

> Os nomes exatos das ações e variáveis podem variar um pouco conforme a versão do iOS. O guia detalhado fica em `docs/ATALHO-IOS.md`.

**Limitação aceita:** se o iPhone estiver sem internet na hora da compra, a chamada do Atalho falha e a compra não é registrada. Nesse caso o lançamento é feito à mão. O guia da #18 deve deixar isso explícito.

### 5.2 Contrato do endpoint

`POST /api/transactions/apple-pay`

```http
Authorization: Bearer dvf_xxxxxxxxx
Content-Type: application/json

{
  "amount": "R$ 25,90",          // string ou número; obrigatório
  "merchant": "Padaria São José", // obrigatório
  "card": "Nubank",               // opcional
  "occurredAt": "2026-12-10T14:30:00-03:00" // opcional; ISO 8601 com fuso; padrão = agora
}
```

Respostas (sempre JSON e sempre com `message` pronta para notificação):

| Status | Quando | Exemplo de `message` |
|---|---|---|
| 201 | Registrado | `✅ R$ 25,90 · Padaria São José · Alimentação` |
| 200 | Duplicado (ver abaixo); devolve o lançamento existente com `duplicate: true` | `ℹ️ Já registrado: R$ 25,90 · Padaria São José` |
| 400 | Valor ou estabelecimento inválido, ou valor acima do limite | `⚠️ Não consegui ler o valor "abc"` |
| 400 | Valor negativo (estorno) | `↩️ Estorno/valor negativo não registrado: -R$ 25,90` |
| 400 | Moeda estrangeira | `🌎 Compra em moeda estrangeira não registrada: US$ 12.00. Lance manualmente em R$.` |
| 400 | `occurredAt` fora do formato ISO 8601 com fuso | `⚠️ Data inválida` |
| 400 | `occurredAt` mais de 5 minutos à frente de agora | `⚠️ Data no futuro` |
| 401 | Token ausente, inválido ou revogado | `🔒 Token inválido. Gere um novo em Ajustes.` |
| 429 | Mais de 10 chamadas no mesmo minuto com o mesmo token (ver abaixo) | `⏳ Muitas compras seguidas. Tente de novo em instantes.` |
| 429 | Mais de 100 chamadas no mesmo dia com o mesmo token (ver abaixo) | `⏳ Limite de 100 compras por dia atingido. Lance manualmente.` |
| 500 | Erro inesperado (ex.: banco fora do ar) | `❌ Não consegui registrar agora. Lance manualmente.` |

Corpo de sucesso: `{ id, amountCents, merchant, category: { id, name } | null, budget: { limitCents, spentCents, percent } | null, duplicate, message }`.

**Alerta de meta:** se a categoria do lançamento tem meta, `budget` traz o limite, o gasto do mês (já com a compra) e o % gasto, com as mesmas contas da tela de Metas (§6). A partir de 80% do limite, a `message` ganha uma segunda linha:

```text
✅ R$ 25,90 · Padaria São José · Alimentação
⚠️ 85% da meta de Alimentação
```

Estourada (≥ 100%), a linha é `🚨 112% da meta de Alimentação (estourou)`. Sem categoria ou sem meta, `budget: null` e a `message` fica numa linha só.

Nas mensagens de rejeição, `<valor>` é o valor como foi recebido do Atalho.

Fluxo: autenticar token → rate limit → validar com Zod → converter valor (§5.4; rejeita negativo, moeda estrangeira e valor acima de R$ 100.000,00) → normalizar estabelecimento (§5.3) → checar duplicidade → sugerir categoria (§5.5) → inserir (`expense`, `variable`, `apple_pay`) → buscar a meta da categoria → montar `message`.

**Duplicidade:** mesmo usuário + mesmo `merchant_normalized` + mesmo `amount_cents` + `source = apple_pay`, com `created_at` nos últimos **3 minutos** (a janela é contada pelo momento do registro, não pelo `occurredAt`). Protege contra o Atalho disparar duas vezes.

Efeito colateral aceito: duas compras legítimas iguais no mesmo lugar em menos de 3 minutos viram uma só. A `message` "ℹ️ Já registrado" avisa, e a segunda é lançada à mão.

**Data da compra:** sem `occurredAt` (ou com ele vazio), vale o momento do registro. Uma data mais de 5 minutos à frente de agora é recusada; a folga cobre relógios fora de sincronia. Datas no passado são aceitas.

**Concorrência:** a checagem de duplicidade e o insert rodam numa transação com `pg_advisory_xact_lock` por usuário + estabelecimento normalizado + valor. Se o Atalho disparar duas vezes ao mesmo tempo, a segunda chamada espera a primeira e devolve o lançamento dela como duplicado.

**Rate limit:** até **10 chamadas por minuto por token**, contadas no banco (`api_token_rate_limits`) para valer em todas as instâncias da Vercel. A janela é fixa: começa na primeira chamada depois de a anterior acabar e dura 1 minuto. A contagem é um upsert atômico, então chamadas simultâneas não se perdem. Toda chamada autenticada conta, inclusive as recusadas com 400 e os duplicados; sem token válido não conta (adivinhar um é inviável, e o 401 sai antes). A 11ª chamada recebe 429 sem o corpo ser lido. Protege contra um token vazado encher o extrato. Sem `Retry-After`: o Atalho só mostra a `message`. (ver #74)

**Teto diário:** além disso, até **100 chamadas por dia por token**, no dia do calendário em São Paulo, contadas no mesmo upsert (`day_key`, `day_count`). Valem as mesmas regras de contagem, inclusive para as chamadas já recusadas pelo limite do minuto: um token vazado disparando sem parar chega ao teto em uns 10 minutos. A 101ª chamada do dia recebe 429 com a mensagem do teto diário, que vem antes da do minuto (passado o teto, "tente de novo em instantes" não seria verdade). A contagem recomeça à meia-noite de São Paulo. (ver #85)

**Aviso de bloqueio:** a primeira chamada recusada de cada janela (a 11ª do minuto ou a 101ª do dia) grava `api_tokens.rate_limited_at` e manda uma falha para o check do Apple Pay no Healthchecks.io, os dois no `after()`, sem atrasar a resposta. O corpo do aviso diz só qual limite foi atingido (`limite por minuto` ou `limite diário`), sem token, prefixo, id nem valores. As recusas seguintes da mesma janela não repetem, para um token vazado não gerar uma escrita e um aviso por chamada. Em Ajustes → Tokens de API, o token mostra "Bloqueado pelo limite hoje às 14:32. Se não foi você, revogue o token." por 7 dias de calendário depois do último bloqueio. (ver #85)

**Segurança:** nunca logar o token nem o cabeçalho `Authorization`.

### 5.3 Normalização do estabelecimento (`normalizeMerchant`)
1. minúsculas;
2. remover acentos;
3. **prefixos que indicam categoria:** alguns prefixos são mapeados direto para o `key` de uma categoria padrão **antes** de serem removidos (ex.: `ifd*` → `food`). Essa dica de categoria é devolvida junto com o nome normalizado e usada em §5.5;
4. remover prefixos de adquirentes/intermediadores (`pag*`, `mp*`, `sumup*`, `pg*`, `ifd*`, etc.);
5. trocar pontuação por espaço;
6. remover sufixos societários (`ltda`, `me`, `epp`, `eireli`, `sa`, `s a`) **só quando estão no fim do nome**;
7. remover espaços duplicados e das pontas.

Exemplos: `"PADARIA SÃO JOSÉ LTDA"` → `padaria sao jose`; `"PAG*PadariaSaoJose"` → `padariasaojose`; `"Drogaria São Paulo S.A."` → `drogaria sao paulo`; `"IFD*Restaurante Bom Prato"` → `restaurante bom prato` (dica: `food`); `"ME GUSTA BURGER"` → `me gusta burger` (o `me` não está no fim, então fica).

Nomes que chegam colados, como `padariasaojose`, não casam com nenhuma palavra-chave e ficam sem categoria na primeira compra. Depois que o usuário categoriza, o histórico (§5.5, passo 1) resolve as próximas.

### 5.4 Conversão do valor (`parseAmountToCents`)
Aceita número ou string. Ignora `R$` e espaços (inclusive o espaço não separável ` `). O separador decimal é o **último** `,` ou `.` seguido de exatamente 1 ou 2 dígitos no fim; os demais separadores são de milhar.

- **Sinal de menos não é mais ignorado:** valor negativo (string com `-` ou número < 0) é um estorno e é **rejeitado**, sem registrar.
- **Moeda estrangeira** (`US$`, `$` sem o `R`, `€`, `£`, códigos como `USD`/`EUR`, etc.) é **rejeitada**, sem registrar. Só `R$` ou nenhum símbolo são aceitos.
- O parser devolve erros distintos (inválido, negativo, moeda estrangeira) para o endpoint montar a `message` certa (§5.2).

| Entrada | Centavos |
|---|---|
| `"R$ 25,90"` | 2590 |
| `"R$ 1.234,56"` | 123456 |
| `"25.9"` | 2590 |
| `"1,234.56"` | 123456 |
| `"1.234"` | 123400 |
| `"10"` | 1000 |
| `25.9` (número) | 2590 |
| `"abc"`, `""`, `"0"` | erro (inválido) |
| `"-R$ 25,90"`, `"R$ -25,90"`, `-25.9` (número) | erro (negativo) |
| `"US$ 12.00"`, `"€ 8,50"`, `"USD 12.00"` | erro (moeda estrangeira) |

O parser rejeita zero. O **endpoint do Apple Pay** também rejeita valores acima de R$ 100.000,00 (provável erro de leitura). Esse teto não vale para lançamentos manuais (§3.1).

### 5.5 Categorização automática (`suggestCategory`)
Ordem:
1. **Histórico:** categoria do lançamento mais recente do mesmo usuário com o mesmo `merchant_normalized` e `category_id` preenchido. Se a categoria desse lançamento estiver arquivada, vale o lançamento categorizado anterior com categoria ativa.
2. **Dica do prefixo:** se a normalização (§5.3, passo 3) devolveu uma dica (ex.: `ifd*` → `food`), usar a categoria com esse `key`. Se ela estiver arquivada, segue para as regras.
3. **Regras por palavra-chave:** lista ordenada em `src/features/categorization/rules.ts`, com casamento por **palavra inteira** sobre o nome normalizado, mapeando para o `key` de uma categoria padrão. As regras mais específicas vêm primeiro (ex.: "mercado livre" antes de "mercado"; Assinaturas antes de Compras, para "amazon prime video" não cair em `amazon`). Vale só a **primeira** regra que casar: se a categoria dela estiver arquivada, a compra fica sem categoria, sem tentar a regra seguinte (senão "mercado livre" com Compras arquivada viraria Mercado).
4. **Nenhuma:** `category_id = null`; o lançamento vai para "A categorizar".

Quando o usuário corrige a categoria de uma compra, as próximas no mesmo estabelecimento seguem a correção (pelo passo 1).

Regras iniciais (sugestão):
| key | Palavras |
|---|---|
| shopping | mercado livre, amazon, shopee, magalu, magazine luiza, renner, riachuelo, c&a, zara |
| groceries | supermercado, mercado, atacadao, assai, carrefour, pao de acucar, hortifruti, sacolao, emporio |
| food | ifood, restaurante, lanchonete, padaria, pizzaria, burger, mcdonalds, mc donald s, mc donalds, mcdonald s, starbucks, cafeteria, cafe, sorveteria, acai |
| transport | uber, 99app, 99 pop, 99 taxi, posto, shell, ipiranga, estacionamento, estapar, sem parar, metro |
| health | drogaria, farmacia, droga raia, drogasil, pague menos, laboratorio, clinica |
| subscriptions | netflix, spotify, apple com, disney, prime video, youtube |
| leisure | cinema, cinemark, ingresso, teatro |
| personal_care | barbearia, salao, cabeleireiro, estetica |
| pets | pet, petz, cobasi, veterinario |

- `99` sozinho **não** é palavra-chave (casaria com qualquer nome que tenha "99"); usar só as variações específicas acima.
- Palavras curtas ou ambíguas (`cafe`, `pet`, `metro`, `shell`) precisam de testes com casos que devem casar e casos que não devem (ex.: `metro` não casa com `metropole`).
- A lista é um ponto de partida e será ajustada com dados reais.

## 6. Telas

Navegação mobile-first. **Barra inferior:** Início · Extrato · **[+]** · Relatórios · Metas. **Cabeçalho:** título da tela, botão de olho e ícone de Ajustes.

| Tela | Conteúdo |
|---|---|
| **Login** | E-mail e senha, ou **Entrar com Face ID** (passkey). Sem cadastro público. |
| **Início** (`/`) | Entradas, saídas e saldo do mês; comparação dos gastos com o mesmo período do mês anterior (ver abaixo); top categorias; aviso de Atalho parado (ver abaixo); metas em atenção; contador "A categorizar"; últimos lançamentos. |
| **Extrato** (`/extrato`) | Seletor de período (Dia / Semana / Mês / Ano / Personalizado) com setas ‹ ›, estado na URL; resumo do período; lista agrupada por dia com total diário; filtros (tipo, categoria, fixo/variável, sem categoria) e busca pela descrição, ignorando maiúsculas e acentos. |
| **Novo/editar lançamento** (drawer do **+**) | Saída/Entrada; nesta ordem: valor (teclado numérico, com foco), categoria (grade de ícones), descrição (opcional com categoria), data (atalhos Hoje e Ontem + outra data), fixo/variável (só saída, padrão Variável), observação. **Salvar** no cabeçalho do drawer, sempre visível com o teclado aberto. Excluir com confirmação. |
| **Relatórios** (`/relatorios`) | Abas: **Calendário** (gasto por dia, intensidade de cor; toque abre o dia), **Entradas x Saídas** (barras por mês ou por dia + saldo), **Mensal** (por categoria, % do total, variação vs. mês anterior, fixos x variáveis). |
| **Metas** (`/metas`) | Limite mensal por categoria, barra de progresso, quanto resta, média diária disponível (ver abaixo). Estados: ok (< 80%), atenção (80–99%), estourou (≥ 100%). |
| **Ajustes** (`/ajustes`) | Categorias, Recorrentes, Tokens de API, Atalho do iPhone (URL + passos + último registro recebido), Tema, Passkeys (Face ID), Sair. |

**Botão de olho:** esconde todos os valores (`R$ ••••`), inclusive em gráficos e tooltips. A escolha fica guardada num **cookie**, lido no servidor: a página já é renderizada com os valores ocultos, sem "piscar" ao carregar. (Não usar `localStorage`, que só é lido no cliente depois da renderização.)

**Mesmo período do mês anterior:** do dia 1 até o dia de hoje no mês atual, comparado com o dia 1 até o mesmo dia do mês anterior. Nos dias 29 a 31, se o mês anterior for mais curto, o período vai até o último dia dele (ex.: em 31/03, compara com 01/02–28/02).

**Aviso de Atalho parado (Início):** quem já recebeu alguma compra pelo Apple Pay e está há **7 dias** ou mais sem receber outra vê um aviso discreto ("Nenhuma compra do Apple Pay há 9 dias"), que leva a Ajustes → Atalho do iPhone. O **X** adia o aviso por 7 dias.

**Média diária disponível (Metas):** quanto resta do limite ÷ dias restantes no mês, **contando hoje** (ex.: no dia 30 de um mês de 30 dias, divide por 1).

**Visual:** limpo, mobile-first (testar em 390 px), respeitando as safe areas do iPhone. No desktop, o conteúdo fica centralizado numa coluna estreita. Tema claro/escuro seguindo o sistema. Verde para entradas, vermelho para saídas.

## 7. Categorias padrão

Criadas automaticamente para cada novo usuário pelo `pnpm user:create`, com `ensureDefaultCategories` (seed idempotente: só insere as que faltam e não recria as arquivadas). Para usuários que já existiam: `pnpm categories:seed`.

Nas listas, a ordem é alfabética em pt-BR, com as categorias "Outros" (`other_expense`, `other_income`) no fim.

**Saídas**
| key | Nome | Ícone (lucide) |
|---|---|---|
| food | Alimentação | utensils |
| groceries | Mercado | shopping-cart |
| transport | Transporte | car |
| housing | Moradia | house |
| bills | Contas | receipt |
| health | Saúde | heart-pulse |
| subscriptions | Assinaturas | repeat |
| leisure | Lazer | party-popper |
| shopping | Compras | shopping-bag |
| education | Educação | graduation-cap |
| personal_care | Cuidados pessoais | sparkles |
| pets | Pets | paw-print |
| travel | Viagem | plane |
| taxes | Impostos e taxas | landmark |
| other_expense | Outros | ellipsis |

**Entradas**
| key | Nome | Ícone |
|---|---|---|
| salary | Salário | briefcase |
| freelance | Freelance | laptop |
| investments | Rendimentos | trending-up |
| refund | Reembolso | undo-2 |
| other_income | Outros | ellipsis |

Moradia = aluguel/condomínio; Contas = luz, água, internet, celular.

## 8. Lançamentos recorrentes

- `generateDueRecurring(userId, until)` cria os lançamentos das ocorrências vencidas até `until`, começando depois de `last_generated_on` (ou em `start_date`), respeitando `end_date` e `active`, e atualiza `last_generated_on`.
- Idempotente via `recurrence_key` único (insert com "on conflict do nothing"), na mesma transação que atualiza `last_generated_on`.
- O mecanismo principal é o **Vercel Cron** diário (`/api/cron/recurring`, protegido por `CRON_SECRET`), agendado para a madrugada de São Paulo (ex.: `0 6 * * *` em UTC = 03:00 em São Paulo).
- Se a geração falhar para algum usuário, os outros são gerados normalmente e a rota do cron responde **500** com o resumo, para a execução não aparecer como sucesso. (ver #72)
- Como garantia, também roda quando o app abre (layout autenticado), mas **no máximo uma vez por dia por usuário** e **fora da renderização** (com `after()` do Next.js ou equivalente), para não atrasar a página.
- "Hoje" e `until` são sempre calculados no fuso **America/Sao_Paulo**, inclusive no cron, que roda em UTC.
- **Editar uma regra afeta só as ocorrências futuras.** Os lançamentos já gerados e o `last_generated_on` ficam como estão.
- Os lançamentos gerados têm `source = recurring` e podem ser editados ou excluídos individualmente. Um lançamento excluído não é recriado, porque a geração só olha para ocorrências posteriores à última gerada.
- Cada ocorrência é calculada a partir da âncora (`start_date` + n semanas, meses ou anos), nunca a partir da anterior. Os lançamentos gerados ficam às 12:00 de São Paulo do dia da ocorrência. A lógica pura fica em `src/features/recurring/occurrences.ts`.
- **Trava diária:** a tabela `recurring_runs` guarda o último dia em que a geração rodou para o usuário. Ao abrir o app, a geração só roda se conseguir reservar o dia; o cron também marca o dia. Se a geração falhar, a reserva é desfeita para a próxima abertura tentar de novo.
- **Ao salvar uma regra** (criar, editar ou reativar), a action já gera as ocorrências vencidas até hoje. Sem isso, uma regra criada depois da geração do dia só geraria amanhã.
- **Confirmação do retroativo:** se salvar a regra for criar mais de 3 lançamentos de uma vez, o formulário pergunta antes ("Isso vai criar 14 lançamentos, de mar/2026 a dez/2026. Confirmar?"), com a mesma função que a geração usa. Protege contra uma data de início digitada errada. Não há limite para a data de início.
- **Pausar** para a geração. **Reativar** não gera o período pausado: `last_generated_on` passa a ser pelo menos ontem, e a regra volta a valer de hoje em diante.
- **Excluir uma regra** mantém os lançamentos já gerados (`recurring_rule_id` vira `null`).

## 9. Segurança

- Todas as consultas e mutações filtram por `user_id`, que vem **sempre da sessão** (ou do token de API), nunca de dados enviados pelo cliente.
- Tokens de API: só o hash é salvo. Podem ser revogados. O endpoint do Apple Pay aceita até 10 chamadas por minuto e 100 por dia por token, com a contagem no banco (§5.2). Um bloqueio aparece em Ajustes → Tokens de API e alerta pelo Healthchecks.io, para perceber um vazamento e revogar. (ver #74, #85)
- O service worker **não** guarda em cache páginas dinâmicas nem respostas de `/api` (são dados financeiros).
- Cabeçalhos HTTP de segurança em todas as rotas, definidos em `src/lib/security-headers.ts` e usados pelo `headers()` do `next.config.ts`: `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` e uma `Permissions-Policy` que desliga câmera, microfone, geolocalização, pagamento, USB e Topics (a área de transferência continua liberada para o botão de copiar). O `/sw.js` mantém a CSP própria, numa regra posterior que a substitui. O `Strict-Transport-Security` vem da Vercel. A CSP completa (`script-src`/`style-src`) não entrou: com nonce ela exige renderização dinâmica e é incompatível com o Partial Prerendering do `cacheComponents`. Fica para outra issue. (ver #69)
- Logs de erro do servidor e dos scripts não trazem a consulta nem os parâmetros do banco: o erro passa por `describeError` (ou `formatError`, nos scripts), de `src/lib/errors.ts`, que mantém só nome, `code` do Postgres, mensagem da causa, tabela e restrição. Falha de conexão vira `ConnectionError` com o motivo no `code` (`ECONNREFUSED`, `CONNECTION_TIMEOUT`, `WEBSOCKET_ERROR`…), sem a mensagem, que pode trazer o host. O WebSocket do Node não informa o motivo ao driver do Neon, então porta recusada, DNS e queda costumam aparecer como `WEBSOCKET_ERROR`. (ver #72) Uma regra de lint recusa passar o erro cru para `console.error`/`console.warn`. (ver #73)
- O logger padrão do Better Auth (1.7) loga o erro do banco inteiro, com a consulta e os parâmetros: por exemplo `logger.error("Failed to delete session from database", e)` no sign-out, onde o parâmetro é o token da sessão, e `logger.error(e.message)` no tratamento de erros da API. Por isso o `betterAuth` usa `logger: { log: authLog }` (`src/lib/auth-logger.ts`): erros passam por `describeError`, texto é cortado a partir de `Failed query:` e outros objetos são omitidos (o fallback de join loga o `where` com os valores). Limite: o adapter (a fábrica de adapters e o adapter do Drizzle) usa o logger global do Better Auth, que só segue esta configuração dentro de uma requisição; fora dela (nos scripts) cai no padrão. Ali ele loga avisos de configuração e o `where` do fallback de join, não o erro, que sobe e passa por `formatError`. (ver #73)
- Backup do banco criptografado com `age` antes de sair do runner. A chave privada fica só com o dono (gerenciador de senhas e cópia offline), fora do GitHub e do Backblaze. O usuário do banco usado no backup só lê (`pg_read_all_data`), e os segredos ficam num environment do GitHub restrito à `main`. Como o repositório é público, o log não traz host, tamanho nem contagens. (ver #71)
- Sessão longa (~60 dias), para não precisar logar toda hora no iPhone.
- Passkey (Face ID / Touch ID) pelo plugin `@better-auth/passkey`, com a senha sempre como alternativa. Funciona só no host do `BETTER_AUTH_URL` (Production e `localhost`), nunca nas previews (ver `docs/DEPLOY.md`, "Passkeys"). Cadastrar exige sessão criada há menos de 24 h (`session.freshAge`): quem rouba um cookie de sessão não consegue pôr a própria passkey na conta. O login com passkey exige verificação do usuário (`userVerification: "required"`) e cria a mesma sessão de 60 dias. (ver #75)
- Cadastro público desabilitado; usuários são criados por script (`pnpm user:create`). Conferir na documentação do Better Auth se o `disableSignUp` bloqueia também a criação pelo servidor; se bloquear, o script cria o usuário pelo adapter, usando a função de hash de senha do próprio Better Auth.
- Troca de senha por script (`pnpm user:password`): grava o hash pelo adapter do Better Auth e encerra todas as sessões do usuário. Não há "esqueci a senha" no app.
- Rate limit do Better Auth com as regras padrão (3 tentativas de login a cada 10 s por IP), com a contagem no banco (tabela `rate_limit`), para valer em todas as instâncias da Vercel. O IP vem do `x-forwarded-for`, que a Vercel sobrescreve. (ver #36)
- Nas previews da Vercel, a URL base do Better Auth vem da URL dinâmica da Vercel e/ou os domínios de preview **do projeto** entram em `trustedOrigins` (não liberar `*.vercel.app` inteiro).

## 10. Fora do escopo (por enquanto)

Web Push, exportação CSV, importação de extrato bancário (OFX), multiusuário com convite, 2FA por código (TOTP). Estão no backlog do board.

## 11. Decisões

Registro das decisões tomadas antes do início da implementação (10/12/2026). As seções acima já estão atualizadas; aqui fica o resumo.

### Ambiente
- Produção na Vercel com **Node 24 LTS**: `engines.node: "24.x"` e `packageManager: "pnpm@12.28.0"`. Localmente pode rodar Node 26; se causar problema, troca para 24. (§2)

### Apple Pay
- **Valor negativo** (estorno) é rejeitado, com a `message` `↩️ Estorno/valor negativo não registrado: <valor>`. O sinal de menos deixou de ser ignorado. (§5.2, §5.4)
- **Moeda estrangeira** é rejeitada, com a `message` `🌎 Compra em moeda estrangeira não registrada: <valor>. Lance manualmente em R$.` (§5.2, §5.4)
- **Duplicidade:** janela de 3 minutos contada pelo `created_at`. Duas compras iguais no mesmo lugar em menos de 3 minutos virarem uma é aceitável; o "ℹ️ Já registrado" avisa. (§5.2)
- **Normalização:** alguns prefixos viram dica de categoria antes de serem removidos (ex.: `ifd*` → `food`); sufixos societários só saem do fim do nome. Nomes colados (`padariasaojose`) ficam sem categoria na primeira vez, e o histórico resolve depois. (§5.3, §5.5)
- **Palavras-chave:** `99` sozinho saiu; entram `99app`, `99 pop`, `99 taxi`. `cafe`, `pet`, `metro` e `shell` ganham testes. A lista será ajustada com dados reais. (§5.5)
- **Sem internet na hora da compra:** a compra não é registrada. Limitação aceita, documentada no guia do Atalho (#18). (§5.1)
- **Teto de R$ 100.000,00** só no Apple Pay. Lançamento manual só precisa ser > 0. (§3.1, §5.4)
- **`occurredAt`:** fora do ISO 8601 com fuso, 400 `⚠️ Data inválida`; mais de 5 minutos à frente de agora, 400 `⚠️ Data no futuro`. (§5.2; ver #16)
- **Disparo duplo simultâneo:** duplicidade e insert numa transação com advisory lock (usuário + estabelecimento + valor). (§5.2; ver #16)

### Recorrentes
- Editar uma regra afeta só ocorrências futuras; lançamentos já gerados e `last_generated_on` não mudam. (§8)
- A geração ao abrir o app roda no máximo uma vez por dia por usuário, fora da renderização (`after()` ou equivalente). O cron diário é o mecanismo principal. (§8)
- "Hoje" e `until` sempre no fuso America/Sao_Paulo, inclusive no cron (que roda em UTC). O cron é agendado para a madrugada de São Paulo. (§3.2, §8)

- Trava de "1x por dia" na tabela `recurring_runs`. O `after()` de um Server Component não pode gravar cookie, e um controle em memória não vale entre instâncias da Vercel. (§4, §8; ver #12)
- Reativar uma regra pausada não gera o período pausado. (§8; ver #12)
- Data de início sem limite no passado. Acima de 3 lançamentos criados de uma vez, o formulário pede confirmação com a quantidade e os meses. (§8; ver #12)
- Excluir uma regra mantém os lançamentos já gerados; a confirmação avisa disso. (§8; ver #12)

### Infra e autenticação
- Previews e desenvolvimento local usam a branch `dev` do Neon; só Production usa a `main`. (§2)
- `BETTER_AUTH_URL` nas previews: URL dinâmica da Vercel e/ou `trustedOrigins` com os domínios de preview do projeto. (§2, §9)
- `user:create`: conferir na documentação; se o `disableSignUp` bloquear, criar pelo adapter com o hash de senha do Better Auth. (§9)
- Funções da Vercel na região `gru1` (São Paulo), igual ao banco. (§2; ver #3)
- **Alertas** por serviços externos gratuitos, sem dependência nova: UptimeRobot no `/api/health` a cada 30 min (menos que isso manteria o Neon Free acordado e estouraria o limite de CU-h) e Healthchecks.io para o cron e o Apple Pay, por `fetch` (`src/lib/alerts.ts`). O check dos recorrentes também alerta se o cron não rodar; o do Apple Pay só com falha explícita, porque compras não são periódicas. O aviso não leva a mensagem do erro, que pode ter valores. Alertas e log drains da Vercel exigem plano pago; o Sentry traria uma dependência grande. Passo a passo no `docs/DEPLOY.md`. (ver #72)
- **Backup** diário de Production (04:30 de São Paulo) por GitHub Actions (`.github/workflows/backup.yml` e `scripts/backup-db.sh`): `pg_dump` → `age` → bucket privado no Backblaze B2, com as últimas 90 cópias. É diário, e não semanal, porque o Neon Free só restaura até 6 horas atrás. O B2 é grátis até 10 GB e não pede cartão; artefatos do Actions foram descartados porque são públicos. Sessões e contadores de rate limit ficam de fora. O Healthchecks.io avisa se falhar ou não rodar. Configuração, chave e teste de restauração no `docs/DEPLOY.md`. (ver #71)
- **Testes de integração** (`*.db.test.ts`, `pnpm test:db`) num Postgres 18 em container: service no CI, `compose.yaml` no local. Uma branch temporária do Neon foi descartada: exigiria segredo no CI de um repositório público, não rodaria em PR de fork e gastaria CU-h. O código testado é o mesmo `src/lib/db` da produção: o driver do Neon só fala WebSocket, então os testes trocam a classe do socket por uma conexão TCP (`src/test/db/tcp-websocket.ts`). As migrações do `drizzle/` são aplicadas pelo migrator do Drizzle, num banco recriado a cada execução. A suíte só aceita host local e banco terminado em `_test`. (ver #76)
- **Passkey** em vez de 2FA por TOTP (#75): o Face ID é mais rápido que digitar um código no iPhone, e a senha fica como reserva. O plugin vem num pacote à parte, `@better-auth/passkey`, do mesmo monorepo do Better Auth, na mesma versão. `rpID` e `origin` saem do `BETTER_AUTH_URL` (`src/lib/passkey-config.ts`); nas previews a passkey fica desligada, porque cada deploy tem um host próprio sob `vercel.app` (Public Suffix List). Trocar o domínio de Production invalida as passkeys: é preciso cadastrar de novo. (§9)
- Passkey em Ajustes → Passkeys (`/ajustes/passkeys`): cadastrar (nome até 50 caracteres, sugerido pelo aparelho, porque o iPhone não informa o modelo), listar (nome e data) e remover com confirmação. Remover apaga a linha na hora, por Server Action filtrada por `user_id`; dá para remover todas, já que a senha continua. Sessão com mais de 24 h vê "Entrar de novo com a senha", que sai e volta para a página depois do login. O preenchimento automático da passkey no campo de e-mail (`autocomplete="username webauthn"`) ficou para outra issue. (§6; ver #75)
- Service worker manual em `public/sw.js`, sem Serwist (#7): o `@serwist/next` depende de webpack e o `@serwist/turbopack` ainda é experimental e traria dependências novas. Como só assets estáticos vão para o cache, o SW manual é mais simples e fica coberto por testes. (§2)

### Interface
- Botão de olho: preferência em **cookie**, lida no servidor, para não piscar (antes era `localStorage`). (§6; ver #6)
- "Mesmo período do mês anterior": nos dias 29 a 31, limitado ao último dia do mês anterior. (§6)
- Média diária disponível das metas conta o dia de hoje. (§6)
- Telas de erro sempre com caminho de volta, porque o PWA não tem barra de endereço. Erro numa tela do app: `src/app/(app)/error.tsx`, dentro do shell. Erro no layout de `(app)` (ex.: banco fora do ar ao validar a sessão) ou no login: `src/app/error.tsx`, sem o shell. Erro no layout raiz: `src/app/global-error.tsx`. URL inexistente: `src/app/not-found.tsx`. Todas têm link para o Início; as de erro também têm **Tentar de novo** (`retry`, que busca de novo no servidor). As de erro nunca mostram a mensagem do erro, só o `digest`, que liga a tela ao log. (ver #70)

### Lançamentos
- Descrição opcional no lançamento manual: vazia, grava o nome da categoria. Só é obrigatória quando não há categoria ("A categorizar"). Até 100 caracteres. (§4; ver #9)
- `occurred_at` do lançamento manual: hoje = agora; outro dia = 12:00 de São Paulo; na edição, o dia sem mudança mantém o horário. (§3.2; ver #9)
- Fixo/variável obrigatório em saída, padrão "Variável". (§4; ver #9)

### Categorização
- Histórico: se a categoria do lançamento mais recente no estabelecimento estiver arquivada, vale o lançamento categorizado anterior com categoria ativa. (§5.5; ver #15)
- Só a primeira regra por palavra-chave que casar conta: se a categoria dela estiver arquivada, a compra fica sem categoria, sem tentar a próxima regra. Dica de prefixo com categoria arquivada passa para as regras. (§5.5; ver #15)

### Categorias
- Nome único por usuário e tipo entre as ativas, **ignorando maiúsculas** (`lower(name)` no índice), e gravado sem espaços nas pontas (check no banco). (§4; ver #8)
- `color` guarda um **token da paleta** (ex.: `orange`), não um hex: a cor acompanha o tema claro/escuro. `icon` guarda o nome lucide; ícone ou cor desconhecidos caem numa etiqueta cinza. (§4; ver #8)
- Listas em ordem alfabética pt-BR, com "Outros" no fim. (§7; ver #8)
- Em Ajustes → Categorias (`/ajustes/categorias?tipo=entrada`), o tipo é escolhido só na criação e não muda depois. Nome, ícone (lista curada de ~40 em `CATEGORY_ICONS`) e cor são editáveis, inclusive nas categorias padrão; o `key` não muda. (§6; ver #11)
- Arquivar não pede confirmação: o toast tem **Desfazer**. Desarquivar com um nome já usado por uma ativa do mesmo tipo é recusado; é preciso renomear uma delas. (ver #11)
- O filtro de categoria do extrato lista as arquivadas num grupo "Arquivadas" no fim, para achar lançamentos antigos delas. (§6; ver #11)

### Extrato
- Estado na URL, em pt-BR: `periodo` (`dia`, `semana`, `mes`, `ano`, `personalizado`), `data` ou `de`/`ate`, `tipo`, `categoria` (id ou `sem`), `natureza`, `busca`, `limite`. Valor inválido cai no padrão (mês atual, sem filtros). (§6; ver #10)
- No personalizado, as setas deslocam o intervalo pelo mesmo número de dias (01–10/12 › 11–20/12). No seletor, o rótulo é "Datas", para caber em 390 px. (§6; ver #10)
- Botão **Hoje** no seletor, só quando o período na tela não contém hoje: volta ao período atual com o mesmo tipo de período e os mesmos filtros. No personalizado, mantém o número de dias e termina hoje. (§6; ver #10)
- Resumo e saldo de cada dia seguem os filtros e a busca. O total do dia é o saldo (entradas − saídas) e conta todos os lançamentos do dia, mesmo quando a lista foi cortada em 200. (§6; ver #10)
- A busca ignora maiúsculas e acentos com a extensão `unaccent` do Postgres (`unaccent(lower(...))` dos dois lados), escapando `%` e `_`. (§6; ver #10)

### Relatórios
- As abas são subrotas, com links no visual do seletor: **Calendário** em `/relatorios` (a padrão), **Entradas x Saídas** em `/relatorios/entradas-saidas` e **Mensal** em `/relatorios/mensal`. (§6; ver #20)
- Trocar de aba mantém o mês: as outras abas abrem no mês escolhido na aba atual (`?mes=` no Calendário, no Mensal e no diário do Entradas x Saídas; `?ate=`, o último mês da janela, no mensal dele). O Entradas x Saídas abre no **modo diário** desse mês. Sem mês na URL (ou com valor inválido), o link vai sem parâmetro e cada aba abre no seu padrão. A aba atual aponta para a própria URL, sem perder o estado. (§6; ver #61)
- Calendário: o mês fica na URL como `?mes=yyyy-mm`, com setas ‹ › e o botão **Hoje** quando o mês atual não está na tela. Valor ausente ou inválido cai no mês atual de São Paulo. Grade de segunda a domingo. (§3.2, §6; ver #20)
- Calendário: o total de cada dia é só de saídas, da mesma consulta do extrato. As células mostram o valor sem `R$`, em formato compacto: reais arredondados abaixo de R$ 1.000 e "mil"/"mi" a partir daí (`1,2 mil`). Gasto abaixo de R$ 1 aparece como `1`, para o dia não parecer vazio. O valor completo vai para o leitor de tela. Com o olho ativo, a célula mostra `••` e a cor continua. (§3.1, §6; ver #20)
- Calendário: a intensidade da cor sai do **quartil** do dia entre os dias com gasto no mês, e não da divisão pelo maior gasto. Assim um gasto muito alto (ex.: aluguel) não apaga a diferença entre os outros dias. Dias com o mesmo valor têm sempre a mesma cor. Com 1 dia com gasto (ou todos iguais), nível 3 de 4; com 2 dias, níveis 2 e 4. Dia sem gasto fica sem cor. (§6; ver #20)
- Calendário: tocar num dia abre um drawer com o **total de gastos do dia no cabeçalho** e **todos os lançamentos do dia**, entradas inclusive (tocar num deles abre a edição), além do link "Ver no extrato". Os lançamentos do mês chegam junto com a página, para o drawer abrir na hora. (§6; ver #20)
- Entradas x Saídas (`/relatorios/entradas-saidas`), estado na URL em pt-BR: mensal `?meses=6|12&ate=yyyy-mm` (padrão: 6 meses terminando no mês atual; as setas andam a janela inteira) e diário `?modo=diario&mes=yyyy-mm` (setas de 1 mês). Valor inválido cai no padrão. (§6; ver #21)
- Mensal: barras agrupadas de entradas e saídas e linha com o saldo **de cada mês**. Diário: só as barras de saídas e a linha do saldo **acumulado** do mês, começando do zero no dia 1 (as entradas aparecem como subida da linha). A linha para em hoje, ou no último lançamento se houver um com data futura. (§6; ver #21)
- Os totais saem da mesma consulta do extrato (`listStatementDayTotals`, sem filtros), então cada mês e cada dia batem com o extrato. Abaixo do gráfico, uma lista com os mesmos valores: no mensal, todos os meses da janela (tocar abre o diário do mês); no diário, só os dias com lançamento (tocar abre o extrato do dia). A lista é o equivalente acessível do gráfico, que fica oculto para o leitor de tela. (§6; ver #21)
- Botão de olho no gráfico: o eixo Y some e o tooltip mostra `R$ ••••`; barras e linha continuam. Sem animação inicial. Em 390 px, com 12 meses, os rótulos do eixo X alternam quando não cabem; no diário, rótulos nos dias 1, 5, 10… (§6; ver #21)
- Mensal (`/relatorios/mensal`): o mês fica na URL como `?mes=yyyy-mm`, igual ao calendário, com setas ‹ › e botão **Hoje**. A tela traz o resumo do mês (entradas, saídas e saldo, da mesma consulta do extrato), a divisão das saídas em fixos x variáveis (valor e %), a rosca por categoria (cor da categoria, total no centro) e a lista com valor, % do total e variação. As saídas sem categoria entram como "A categorizar", então a soma das categorias (e de fixos + variáveis) é o total de saídas do mês. (§3.3, §6; ver #22)
- Mensal, base da variação: num mês que não é o atual, o mês inteiro contra o mês anterior inteiro. No mês atual, o mesmo período do mês anterior (dia 1 até o mesmo dia, limitado ao último dia dele nos dias 29 a 31, como a Início). Uma legenda diz a base ("Variação comparada com 1 a 15 de nov" / "… com novembro de 2026"). Os valores do mês atual (rosca e lista) são os do mês na tela, sem corte. O destaque usa a mesma base. (§6; ver #22)
- Mensal, variação por categoria: valor em R$ e %, com ↑ em vermelho (gastou mais) e ↓ em verde (gastou menos). Sem gasto na base, "Novo" no lugar do %. Categoria que só teve gasto na base vai para o fim da lista, com R$ 0 e ↓ 100%, sem fatia na rosca. Os % são inteiros, com "<1%" para valores que arredondam para zero; a soma dos % pode dar 99% ou 101%. (§6; ver #22)
- Mensal, destaque "Maior aumento": a categoria com o maior aumento **em R$** sobre a base (o % exagera bases pequenas); categoria nova conta. Sem nenhum aumento, não aparece. Tocar numa categoria (na lista ou no destaque) abre o extrato do mês filtrado por ela; "A categorizar" filtra `categoria=sem&tipo=saida`. (§6; ver #22)
- Mensal, botão de olho: os valores em R$ somem (inclusive o total no centro da rosca); os %, as fatias e as setas continuam. A rosca não tem tooltip nem animação e fica oculta para o leitor de tela: a lista é o equivalente acessível. (§6; ver #22)

### Metas
- Tela `/metas`, só com o mês atual (sem setas). O gasto de cada meta usa o mesmo intervalo do extrato, então bate com o extrato do mês filtrado pela categoria; a edição tem o link "Ver gastos do mês no extrato". (§4, §6; ver #23)
- Situação só com inteiros: estourou com gasto ≥ limite; atenção com gasto ≥ 80% do limite; senão ok. O % exibido é arredondado para baixo (99,9% aparece como 99%), para nunca contradizer a situação. Cores: verde, âmbar e vermelho, com a situação também em texto ("Atenção", "Estourou"). A lógica pura fica em `src/features/budgets/progress.ts`, para o alerta do Atalho (#24) reaproveitar. (§6; ver #23)
- Média diária disponível: o que resta ÷ dias restantes contando hoje (`daysLeftInMonth`), com os centavos arredondados para baixo; não aparece quando nada resta. Estourada, a meta mostra "Passou R$ X". (§6; ver #23)
- Lista ordenada pelo % do limite gasto (maior primeiro, pela fração exata), empate pelo nome. Na criação, o seletor só mostra as categorias de saída ativas sem meta; na edição, só o limite muda (para trocar a categoria, exclui-se e cria-se outra). Excluir pede confirmação. (§6; ver #23)
- Categoria arquivada: a meta some da lista e do card da Início e volta ao desarquivar; a linha fica no banco. (§4; ver #23)
- Início: o card "Metas em atenção" (atenção ou estourou, mesma ordem da tela de Metas) fica entre "A categorizar" e "Top categorias", e some quando nenhuma meta está nesses estados. Tocar leva a `/metas`. (§6; ver #23)
- Botão de olho: os valores em R$ somem; o %, a barra e a situação continuam. (§6; ver #23)

### Tokens de API
- Em Ajustes → Tokens de API (`/ajustes/tokens`): gerar com nome (até 50 caracteres), listar os ativos (nome, prefixo `dvf_` + 6 caracteres, criado em, último uso) e revogar com confirmação. Revogar preenche `revoked_at` e mantém a linha; os revogados não aparecem na lista. (§4, §9; ver #13)
- O token aparece uma única vez, num campo somente leitura e selecionável, com botão Copiar. Se a área de transferência falhar (PWA do iOS), o toast manda tocar e segurar no campo. O token só existe no estado do drawer: fechar pede confirmação e o descarta. Nunca vai para toast, URL ou armazenamento local. (§4; ver #13)
- Bloqueio pelo rate limit nos últimos 7 dias de calendário (São Paulo) aparece na linha do token, em âmbar: "Bloqueado pelo limite ontem às 09:05. Se não foi você, revogue o token." Lógica pura em `apiTokenBlockedLabel` (`src/features/api-tokens/labels.ts`). (§5.2; ver #85)
- `authenticateApiToken(request)` busca pelo hash e marca `last_used_at` numa consulta só (`update … where token_hash = $1 and revoked_at is null returning user_id`). Cabeçalho ausente ou malformado é recusado sem ir ao banco. Nada é logado. (§5.2, §9; ver #13)

### Atalho do iPhone
- Em Ajustes → Atalho do iPhone (`/ajustes/atalho`): último registro recebido via Apple Pay (pelo `created_at` do lançamento mais recente com `source = apple_pay`), URL do endpoint com botão Copiar, atalho para gerar token e o passo a passo completo em seções recolhíveis, para seguir no próprio iPhone. O guia detalhado fica em `docs/ATALHO-IOS.md`; os dois mantêm o mesmo conteúdo essencial. (§5.1, §6; ver #18)
- A URL do endpoint sai do host da requisição (`x-forwarded-host`/`host`), sem variável nova. É de produção só quando `VERCEL_ENV = production` **e** o host é o de `BETTER_AUTH_URL`; senão (localhost, preview, URL de deploy), a tela avisa: "Esta é uma URL de teste. Configure o Atalho pelo app de produção." (Comparar só com `BETTER_AUTH_URL` não pegaria o localhost, que é o próprio `BETTER_AUTH_URL` local.) (ver #18)
- O Atalho não envia `occurredAt`: vale a hora do registro. (§5.2; ver #18)
- Alerta de meta na resposta: campo `budget: { limitCents, spentCents, percent } | null` e, a partir de 80%, uma segunda linha na `message` (`⚠️ 85% da meta de Alimentação`; estourada, `🚨 112% da meta de Alimentação (estourou)`). Contas de `src/features/budgets/progress.ts`, as mesmas da tela de Metas. (§5.2; ver #24)
- A meta é a do mês do `occurredAt` do lançamento em São Paulo; como o Atalho não envia `occurredAt`, na prática é o mês atual. (§5.2; ver #24)
- O duplicado (`ℹ️ Já registrado`) também traz `budget` e a linha do alerta: se a primeira resposta se perdeu na rede, é a única notificação que chega. (§5.2; ver #24)
- Se a busca da meta falhar, a resposta segue `201`/`200` com `budget: null` e sem alerta. O lançamento já foi gravado, e um `500` ("Não consegui registrar") levaria a lançar a compra de novo à mão. (§5.2; ver #24)
- Aviso de Atalho parado na Início, logo abaixo do resumo do mês: aparece quando a compra do Apple Pay mais recente (pelo `created_at`, como em Ajustes → Atalho) foi há 7 dias de calendário ou mais em São Paulo. Quem nunca recebeu nenhuma não vê o aviso (o Atalho não foi configurado). Pega iPhone sem internet, Atalho desativado e token revogado sem olhar os tokens: o sinal é a compra que não chega. Lógica pura em `src/features/shortcut/stale.ts`. (§6; ver #81)
- O prazo é fixo (7 dias, `SHORTCUT_STALE_DAYS`): configurável traria tabela e tela sem ganho para um usuário só. Dispensar **adia por 7 dias**, e não "até a próxima compra": se o Atalho estiver quebrado, a próxima compra nunca chegaria e o aviso não voltaria. A dispensa fica num cookie `httpOnly` gravado por Server Action, que expira junto com ela; vale por aparelho, sem migração. Chegando uma compra, o aviso some sozinho. (§6; ver #81)
