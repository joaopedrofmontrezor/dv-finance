# DV Finance — Especificação do produto

> Documento de referência do projeto. O `CLAUDE.md` traz as regras de trabalho; este arquivo traz **o que** construir.

## 1. Visão geral

DV Finance é um app pessoal de finanças, instalado no iPhone como PWA. A ideia nasceu de uma dor simples: esquecer de anotar os gastos.

**Diferencial:** compras feitas com Apple Pay são registradas sozinhas. Uma automação do app **Atalhos** do iOS (gatilho "Transação" da Carteira) dispara quando o iPhone é aproximado da maquininha e envia o **valor**, o **estabelecimento** e o **cartão** para a API do app. Segundos depois, o gasto aparece no extrato, com a **categoria preenchida automaticamente** a partir das compras anteriores no mesmo lugar. O Atalho mostra uma notificação confirmando o registro.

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

## 2. Stack

| Camada | Escolha |
|---|---|
| Framework | Next.js (App Router) + TypeScript (strict) |
| Gerenciador de pacotes | pnpm |
| UI | Tailwind CSS + shadcn/ui + lucide-react (ícones) + sonner (toasts) |
| Gráficos | Recharts (via componentes de chart do shadcn/ui) |
| Banco | Postgres no **Neon** (branch `main` = produção, branch `dev` = desenvolvimento) |
| ORM / migrações | Drizzle ORM + drizzle-kit (migrações versionadas, nunca `push` em produção). Driver `@neondatabase/serverless` em modo que suporte transações (Pool/WebSocket) |
| Autenticação | Better Auth (e-mail + senha, adapter Drizzle) |
| Validação | Zod |
| Datas | date-fns + @date-fns/tz, locale pt-BR |
| PWA | Web App Manifest + service worker com Serwist |
| Testes | Vitest |
| Deploy | Vercel (deploy automático da `main`; previews por PR) + Vercel Cron |

> Use sempre as versões estáveis atuais e consulte a documentação oficial quando houver dúvida sobre APIs. As bibliotecas mudam.

### Variáveis de ambiente

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Connection string do Neon (dev localmente, main em produção) |
| `BETTER_AUTH_SECRET` | Segredo do Better Auth |
| `BETTER_AUTH_URL` | URL base do app (ex.: `http://localhost:3000`, `https://dv-finance.vercel.app`) |
| `CRON_SECRET` | Protege `/api/cron/*` (a Vercel envia `Authorization: Bearer <CRON_SECRET>`) |

## 3. Regras de domínio

### 3.1 Dinheiro
- Valores **sempre em centavos, como inteiro** (`amount_cents`). Nunca usar float para guardar ou somar dinheiro.
- `amount_cents` é **sempre positivo**; o sentido vem do `type` (`income` = entrada, `expense` = saída).
- Exibição com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`, sempre pelo componente `<Money>` (que respeita o botão de olho).

### 3.2 Datas e fuso horário
- Fuso de referência: **America/Sao_Paulo**.
- Persistir como `timestamptz`. Os limites de dia, semana, mês e ano são calculados no fuso de São Paulo.
- A semana começa na **segunda-feira**.
- Toda lógica de período fica em `src/lib/dates.ts`, com testes.

### 3.3 Classificação dos lançamentos
- `type`: `income` | `expense`
- `nature` (só para `expense`): `fixed` | `variable`
  - Apple Pay → `variable` por padrão
  - Recorrente → `fixed` por padrão (editável)
- `source`: `manual` | `apple_pay` | `recurring`

## 4. Modelo de dados

Tabelas do Better Auth (`user`, `session`, `account`, `verification`) são geradas pela CLI do Better Auth. O `user.id` é `text`.

### `categories`
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk → user | |
| name | text | |
| type | text | `income` \| `expense` |
| icon | text | nome do ícone lucide |
| color | text | cor da paleta do app |
| key | text null | slug estável das categorias padrão (ex.: `food`), usado pelas regras de categorização mesmo se o usuário renomear |
| archived_at | timestamptz null | categorias usadas não são excluídas, são arquivadas |
| created_at | timestamptz | |

Único: (`user_id`, `type`, `name`) entre as não arquivadas.

### `transactions`
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk | |
| type | text | `income` \| `expense` |
| amount_cents | integer | > 0 |
| description | text | manual: digitada; Apple Pay: nome do estabelecimento |
| category_id | uuid null fk | null = "A categorizar" |
| nature | text null | `fixed` \| `variable` (só saídas) |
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

Regra mensal com dia 29–31 em mês mais curto cai no **último dia do mês**.

### `budgets` (metas)
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk | |
| category_id | uuid fk | categoria de saída; único por usuário |
| limit_cents | integer | limite mensal |
| created_at / updated_at | timestamptz | |

### `api_tokens`
| Coluna | Tipo | Notas |
|---|---|---|
| id | uuid pk | |
| user_id | text fk | |
| name | text | ex.: "Atalho iPhone" |
| token_hash | text unique | SHA-256 do token; o token em si **nunca** é salvo |
| prefix | text | primeiros caracteres, só para identificar na lista |
| last_used_at | timestamptz null | |
| created_at | timestamptz | |
| revoked_at | timestamptz null | |

Formato do token: `dvf_` + 32 bytes aleatórios em base64url. É exibido **uma única vez**, na criação.

## 5. Registro automático via Apple Pay

### 5.1 Automação no iPhone (resumo)
1. App **Atalhos** → **Automação** → **+** → **Transação**.
2. Escolher os cartões da Carteira e marcar **Executar Imediatamente** (sem confirmação).
3. Ações:
   - **Obter Conteúdo do URL**: método `POST`, URL `https://<app>/api/transactions/apple-pay`, cabeçalho `Authorization: Bearer <token>`, corpo JSON com `amount` = Valor, `merchant` = Comerciante, `card` = Cartão (variáveis da entrada do atalho).
   - **Obter Valor do Dicionário** `message` do resultado.
   - **Mostrar Notificação** com esse texto.

> Os nomes exatos das ações e variáveis podem variar um pouco conforme a versão do iOS. O guia detalhado fica em `docs/ATALHO-IOS.md`.

### 5.2 Contrato do endpoint

`POST /api/transactions/apple-pay`

```http
Authorization: Bearer dvf_xxxxxxxxx
Content-Type: application/json

{
  "amount": "R$ 25,90",          // string ou número; obrigatório
  "merchant": "Padaria São José", // obrigatório
  "card": "Nubank",               // opcional
  "occurredAt": "2026-12-10T14:30:00-03:00" // opcional; padrão = agora
}
```

Respostas (sempre JSON e sempre com `message` pronta para notificação):

| Status | Quando | Exemplo de `message` |
|---|---|---|
| 201 | Registrado | `✅ R$ 25,90 · Padaria São José · Alimentação` |
| 200 | Duplicado (ver abaixo); devolve o lançamento existente com `duplicate: true` | `ℹ️ Já registrado: R$ 25,90 · Padaria São José` |
| 400 | Valor ou estabelecimento inválido | `⚠️ Não consegui ler o valor "abc"` |
| 401 | Token ausente, inválido ou revogado | `🔒 Token inválido. Gere um novo em Ajustes.` |

Corpo de sucesso: `{ id, amountCents, merchant, category: { id, name } | null, duplicate, message }`.

Fluxo: autenticar token → validar com Zod → converter valor (§5.4) → normalizar estabelecimento (§5.3) → checar duplicidade → sugerir categoria (§5.5) → inserir (`expense`, `variable`, `apple_pay`) → montar `message`.

**Duplicidade:** mesmo usuário + mesmo `merchant_normalized` + mesmo `amount_cents` + `source = apple_pay` nos últimos **3 minutos**. Protege contra o Atalho disparar duas vezes.

**Segurança:** nunca logar o token nem o cabeçalho `Authorization`.

### 5.3 Normalização do estabelecimento (`normalizeMerchant`)
1. minúsculas;
2. remover acentos;
3. remover prefixos de adquirentes/intermediadores (`pag*`, `mp*`, `sumup*`, `pg*`, `ifd*`, etc.);
4. trocar pontuação por espaço;
5. remover sufixos societários (`ltda`, `me`, `epp`, `eireli`, `sa`, `s a`);
6. remover espaços duplicados e das pontas.

Exemplos: `"PADARIA SÃO JOSÉ LTDA"` → `padaria sao jose`; `"PAG*PadariaSaoJose"` → `padariasaojose`; `"Drogaria São Paulo S.A."` → `drogaria sao paulo`.

### 5.4 Conversão do valor (`parseAmountToCents`)
Aceita número ou string. Ignora `R$`, espaços (inclusive o espaço não separável ` `) e sinal de menos inicial. O separador decimal é o **último** `,` ou `.` seguido de exatamente 1 ou 2 dígitos no fim; os demais separadores são de milhar.

| Entrada | Centavos |
|---|---|
| `"R$ 25,90"` | 2590 |
| `"R$ 1.234,56"` | 123456 |
| `"25.9"` | 2590 |
| `"1,234.56"` | 123456 |
| `"1.234"` | 123400 |
| `"10"` | 1000 |
| `25.9` (número) | 2590 |
| `"abc"`, `""`, `"0"` | erro |

Rejeitar zero e valores acima de R$ 100.000,00 (provável erro de leitura).

### 5.5 Categorização automática (`suggestCategory`)
Ordem:
1. **Histórico:** categoria do lançamento mais recente do mesmo usuário com o mesmo `merchant_normalized` e `category_id` preenchido (ignorando categorias arquivadas).
2. **Regras por palavra-chave:** lista ordenada em `src/features/categorization/rules.ts`, com casamento por **palavra inteira** sobre o nome normalizado, mapeando para o `key` de uma categoria padrão. As regras mais específicas vêm primeiro (ex.: "mercado livre" antes de "mercado").
3. **Nenhuma:** `category_id = null`; o lançamento vai para "A categorizar".

Quando o usuário corrige a categoria de uma compra, as próximas no mesmo estabelecimento seguem a correção (pelo passo 1).

Regras iniciais (sugestão):
| key | Palavras |
|---|---|
| shopping | mercado livre, amazon, shopee, magalu, magazine luiza, renner, riachuelo, c&a, zara |
| groceries | supermercado, mercado, atacadao, assai, carrefour, pao de acucar, hortifruti, sacolao |
| food | ifood, restaurante, lanchonete, padaria, pizzaria, burger, mcdonalds, starbucks, cafeteria, cafe, sorveteria, acai |
| transport | uber, 99, posto, shell, ipiranga, estacionamento, estapar, sem parar, metro |
| health | drogaria, farmacia, droga raia, drogasil, pague menos, laboratorio, clinica |
| subscriptions | netflix, spotify, apple com, disney, prime video, youtube |
| leisure | cinema, cinemark, ingresso, teatro |
| personal_care | barbearia, salao, cabeleireiro, estetica |
| pets | pet, petz, cobasi, veterinario |

## 6. Telas

Navegação mobile-first. **Barra inferior:** Início · Extrato · **[+]** · Relatórios · Metas. **Cabeçalho:** título da tela, botão de olho e ícone de Ajustes.

| Tela | Conteúdo |
|---|---|
| **Login** | E-mail e senha. Sem cadastro público. |
| **Início** (`/`) | Entradas, saídas e saldo do mês; comparação dos gastos com o mesmo período do mês anterior; top categorias; metas em atenção; contador "A categorizar"; últimos lançamentos. |
| **Extrato** (`/extrato`) | Seletor de período (Dia / Semana / Mês / Ano / Personalizado) com setas ‹ ›, estado na URL; resumo do período; lista agrupada por dia com total diário; filtros (tipo, categoria, fixo/variável, sem categoria) e busca. |
| **Novo/editar lançamento** (drawer do **+**) | Saída/Entrada, valor (teclado numérico), descrição, categoria (grade de ícones), data, fixo/variável, observação. Excluir com confirmação. |
| **Relatórios** (`/relatorios`) | Abas: **Calendário** (gasto por dia, intensidade de cor; toque abre o dia), **Entradas x Saídas** (barras por mês ou por dia + saldo), **Mensal** (por categoria, % do total, variação vs. mês anterior, fixos x variáveis). |
| **Metas** (`/metas`) | Limite mensal por categoria, barra de progresso, quanto resta, média diária disponível. Estados: ok (< 80%), atenção (80–99%), estourou (≥ 100%). |
| **Ajustes** (`/ajustes`) | Categorias, Recorrentes, Tokens de API, Atalho do iPhone (URL + passos + último registro recebido), Tema, Sair. |

**Botão de olho:** esconde todos os valores (`R$ ••••`), inclusive em gráficos e tooltips. A escolha fica lembrada no aparelho. Com o modo oculto ativo, os valores não podem "piscar" ao carregar a página.

**Visual:** limpo, mobile-first (testar em 390 px), respeitando as safe areas do iPhone. No desktop, o conteúdo fica centralizado numa coluna estreita. Tema claro/escuro seguindo o sistema. Verde para entradas, vermelho para saídas.

## 7. Categorias padrão

Criadas automaticamente para cada novo usuário (seed idempotente).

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
- É chamado pelo **Vercel Cron** diário (`/api/cron/recurring`, protegido por `CRON_SECRET`) e também quando o app abre (layout autenticado), como garantia.
- Os lançamentos gerados têm `source = recurring` e podem ser editados ou excluídos individualmente. Um lançamento excluído não é recriado, porque a geração só olha para ocorrências posteriores à última gerada.

## 9. Segurança

- Todas as consultas e mutações filtram por `user_id`, que vem **sempre da sessão** (ou do token de API), nunca de dados enviados pelo cliente.
- Tokens de API: só o hash é salvo. Podem ser revogados.
- O service worker **não** guarda em cache páginas dinâmicas nem respostas de `/api` (são dados financeiros).
- Sessão longa (~60 dias), para não precisar logar toda hora no iPhone.
- Cadastro público desabilitado; usuários são criados por script (`pnpm user:create`).

## 10. Fora do escopo (por enquanto)

Web Push, exportação CSV, importação de extrato bancário (OFX), multiusuário com convite. Estão no backlog do board.
