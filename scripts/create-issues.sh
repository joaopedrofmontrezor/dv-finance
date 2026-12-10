#!/usr/bin/env bash
# Cria labels, milestones, issues e o board (GitHub Projects) do DV Finance.
#
# Pré-requisitos:
#   gh auth login
#   gh auth refresh -s project      # permissão para criar o board
#
# Uso (na raiz do repositório clonado):
#   bash scripts/create-issues.sh
#
# Pode ser rodado de novo: pula o que já existe (pelo título).

set -euo pipefail

PROJECT_TITLE="DV Finance"

# ---------- checagens ----------
command -v gh >/dev/null 2>&1 || { echo "❌ Instale o GitHub CLI: https://cli.github.com"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "❌ Rode: gh auth login"; exit 1; }
REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner 2>/dev/null) \
  || { echo "❌ Rode este script dentro do repositório clonado."; exit 1; }
OWNER=${REPO%%/*}
gh project list --owner "$OWNER" --limit 1 >/dev/null 2>&1 \
  || { echo "❌ Falta permissão de projects. Rode: gh auth refresh -s project"; exit 1; }

echo "📦 Repositório: $REPO"

# ---------- board ----------
PROJECT_NUMBER=$(gh project list --owner "$OWNER" --limit 100 --format json \
  --jq ".projects[] | select(.title==\"$PROJECT_TITLE\") | .number" | head -n1)
if [ -z "$PROJECT_NUMBER" ]; then
  PROJECT_NUMBER=$(gh project create --owner "$OWNER" --title "$PROJECT_TITLE" --format json --jq .number)
  echo "🗂  Board criado: #$PROJECT_NUMBER"
else
  echo "🗂  Board já existe: #$PROJECT_NUMBER"
fi
gh project link "$PROJECT_NUMBER" --owner "$OWNER" --repo "$REPO" >/dev/null 2>&1 || true

# ---------- labels ----------
label() { gh label create "$1" --color "$2" --description "$3" --force >/dev/null; }
label "feat"      "1D76DB" "Nova funcionalidade"
label "fix"       "D73A4A" "Correção de bug"
label "chore"     "BFD4F2" "Configuração e manutenção"
label "docs"      "0075CA" "Documentação"
label "db"        "5319E7" "Banco de dados / migrações"
label "auth"      "B60205" "Autenticação"
label "ui"        "C5DEF5" "Interface"
label "api"       "0E8A16" "API / rotas"
label "pwa"       "FBCA04" "PWA / iPhone"
label "infra"     "6A737D" "Deploy e infraestrutura"
label "segurança" "B60205" "Segurança"
label "testes"    "F9D0C4" "Testes"
label "backlog"   "EDEDED" "Para depois"
echo "🏷  Labels ok"

# ---------- milestones ----------
M0="M0 · Fundação"
M1="M1 · Lançamentos"
M2="M2 · Apple Pay"
M3="M3 · Visão e relatórios"
M4="M4 · Metas"

EXISTING_MS=$(gh api "repos/$REPO/milestones?state=all&per_page=100" --jq '.[].title')
milestone() {
  if ! grep -Fxq "$1" <<<"$EXISTING_MS"; then
    gh api "repos/$REPO/milestones" -f title="$1" -f description="$2" >/dev/null
  fi
}
milestone "$M0" "Projeto, banco, deploy, login, layout e PWA"
milestone "$M1" "Categorias, lançamentos, extrato e recorrentes"
milestone "$M2" "Registro automático via Atalhos + Apple Pay"
milestone "$M3" "Início, calendário, gráficos e relatório mensal"
milestone "$M4" "Metas de limite por categoria"
echo "🎯 Milestones ok"

# ---------- issues ----------
EXISTING_ISSUES=$(gh issue list --state all --limit 500 --json title --jq '.[].title')

# issue "<título>" "<milestone ou vazio>" "<labels separadas por vírgula>" <<'EOF' corpo EOF
issue() {
  local title="$1" ms="$2" labels="$3" body url
  body=$(cat)
  if grep -Fxq "$title" <<<"$EXISTING_ISSUES"; then
    echo "  • já existe: $title"
    return
  fi
  local args=(--title "$title" --body "$body")
  local IFS=','
  for l in $labels; do args+=(--label "$l"); done
  unset IFS
  if [ -n "$ms" ]; then args+=(--milestone "$ms"); fi
  url=$(gh issue create "${args[@]}")
  gh project item-add "$PROJECT_NUMBER" --owner "$OWNER" --url "$url" >/dev/null
  echo "  ✓ $url  $title"
  sleep 1
}

echo "📝 Criando issues..."

# =====================================================================
# M0 · Fundação
# =====================================================================

issue "Setup do projeto Next.js com TypeScript, Tailwind e shadcn/ui" "$M0" "chore,infra" <<'EOF'
## Objetivo
Criar a base do projeto conforme a stack do `docs/SPEC.md` §2.

## Tarefas
- [ ] Next.js (App Router), TypeScript strict, pasta `src/`, alias `@/*`, pnpm
- [ ] O repositório **já contém** `CLAUDE.md`, `docs/`, `scripts/` e `.claude/`: gerar o scaffold numa pasta temporária e mover para a raiz, preservando esses arquivos
- [ ] Tailwind CSS + shadcn/ui inicializados (só o necessário por enquanto, ex.: `button`)
- [ ] ESLint + Prettier (com plugin de ordenação de classes do Tailwind)
- [ ] Vitest configurado, com um teste de exemplo
- [ ] Scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `format`
- [ ] `.gitignore` ignorando `.env*` (exceto `.env.example`); `.env.example` criado
- [ ] `<html lang="pt-BR">`, metadata com título "DV Finance"
- [ ] README curto: como instalar e rodar
- [ ] Atualizar a tabela de comandos do `CLAUDE.md` se algo mudar

## Critérios de aceite
- `pnpm dev` mostra uma página inicial simples
- `pnpm lint`, `pnpm typecheck`, `pnpm test` e `pnpm build` passam
EOF

issue "Banco de dados Neon com Drizzle ORM" "$M0" "chore,db" <<'EOF'
## Objetivo
Conectar o app ao Postgres do Neon com Drizzle e migrações versionadas.

## Tarefas
- [ ] Instalar `drizzle-orm`, `drizzle-kit` e `@neondatabase/serverless` (modo com suporte a transações, ver SPEC §2)
- [ ] `src/lib/db/index.ts` (conexão) e `src/lib/db/schema/` (um arquivo por domínio + `index.ts`)
- [ ] `drizzle.config.ts`; migrações na pasta `drizzle/`
- [ ] Scripts `db:generate`, `db:migrate`, `db:studio`
- [ ] Rota `GET /api/health` que faz um `select 1` e retorna `{ ok: true }`
- [ ] `DATABASE_URL` no `.env.example`
- [ ] README: usar a branch `dev` do Neon localmente e a `main` em produção

## Critérios de aceite
- `pnpm db:migrate` roda sem erro no Neon (branch dev)
- `/api/health` retorna `{ ok: true }` localmente

## Depende de
Setup do projeto Next.js
EOF

issue "Deploy contínuo na Vercel" "$M0" "chore,infra" <<'EOF'
## Objetivo
Ter o app no ar com HTTPS desde cedo (o Atalho do iPhone precisa de uma URL pública).

> Parte desta issue é manual, feita por mim no painel da Vercel/Neon. O Claude Code prepara a configuração e um checklist.

## Tarefas
- [ ] Checklist em `docs/DEPLOY.md`: importar o repo na Vercel, variáveis de ambiente por ambiente (Production → Neon `main`; Preview/Development → Neon `dev`)
- [ ] Estratégia de migrações em produção: rodar `pnpm db:migrate` antes do `next build` no build da Vercel (documentar o build command)
- [ ] Verificar que nenhum segredo está hardcoded

## Critérios de aceite
- Merge na `main` gera deploy automático
- `https://<app>.vercel.app/api/health` retorna `{ ok: true }`

## Depende de
Banco de dados Neon com Drizzle ORM
EOF

issue "Autenticação com Better Auth (usuário único)" "$M0" "feat,auth,segurança" <<'EOF'
## Objetivo
Login com e-mail e senha, sem cadastro público. Ver SPEC §9.

## Tarefas
- [ ] Better Auth com adapter Drizzle; tabelas geradas pela CLI do Better Auth e migradas com drizzle-kit
- [ ] Rota `/api/auth/[...all]`
- [ ] Cadastro público **desabilitado**
- [ ] Script `pnpm user:create` (pede nome, e-mail e senha no terminal) para criar o usuário
- [ ] Página `/login` em pt-BR, com mensagens de erro amigáveis
- [ ] Proteção de rotas: tudo exige sessão, exceto `/login`, `/api/auth/*`, `/api/transactions/apple-pay`, `/api/cron/*`, `/api/health` e os arquivos do PWA
- [ ] Helper server-side `requireUser()` (retorna o usuário ou redireciona para `/login`)
- [ ] Sessão longa (~60 dias)
- [ ] Logout (pode ser um botão provisório; vai para Ajustes depois)
- [ ] `BETTER_AUTH_SECRET` e `BETTER_AUTH_URL` no `.env.example` e no `docs/DEPLOY.md`

## Critérios de aceite
- Crio meu usuário com `pnpm user:create` e consigo logar
- Deslogado, qualquer rota do app redireciona para `/login`
- Tentativa de cadastro pela API é recusada

## Depende de
Banco de dados Neon com Drizzle ORM
EOF

issue "Layout base mobile-first e navegação" "$M0" "feat,ui" <<'EOF'
## Objetivo
Estrutura visual do app, pensada para o iPhone. Ver SPEC §6.

## Tarefas
- [ ] App shell: cabeçalho (título da tela + espaço para o botão de olho + ícone de Ajustes) e barra inferior fixa: Início · Extrato · **[+]** · Relatórios · Metas
- [ ] Rotas placeholder: `/`, `/extrato`, `/relatorios`, `/metas`, `/ajustes`
- [ ] Botão **+** abre um drawer provisório (o formulário vem na issue de lançamentos)
- [ ] Tema claro/escuro seguindo o sistema (next-themes)
- [ ] Safe areas do iPhone (`viewport-fit=cover`, `env(safe-area-inset-*)`): nada atrás do notch ou da barra de início
- [ ] No desktop, conteúdo centralizado numa coluna estreita

## Critérios de aceite
- Navegação funciona em 390 px de largura
- Aba ativa destacada; temas claro e escuro ok

## Depende de
Autenticação com Better Auth
EOF

issue "Formatação de dinheiro e botão de olho para esconder valores" "$M0" "feat,ui,testes" <<'EOF'
## Objetivo
Base para exibir e digitar valores, e o modo "esconder valores". Ver SPEC §3.1 e §6.

## Tarefas
- [ ] `src/lib/money.ts`: `formatBRL(cents)` e utilitários, com testes
- [ ] Componente `<Money cents={...} />`: formata em BRL, cor opcional (verde entrada / vermelho saída) e mostra `R$ ••••` no modo oculto
- [ ] Botão de olho no cabeçalho; estado em contexto React + `localStorage` (lembra a escolha)
- [ ] Com o modo oculto ativo, os valores **não podem aparecer por um instante** ao carregar a página
- [ ] `<MoneyInput>`: teclado numérico no iPhone (`inputMode="decimal"`), digitação "da direita" (digitar `2590` → `25,90`), retorna centavos

## Critérios de aceite
- Testes de `formatBRL` passam
- A escolha do olho persiste após recarregar a página

## Depende de
Layout base mobile-first e navegação
EOF

issue "Configuração do PWA (instalar no iPhone)" "$M0" "feat,pwa" <<'EOF'
## Objetivo
Permitir instalar o app na tela de início do iPhone. Ver SPEC §9 (cache).

## Tarefas
- [ ] Web App Manifest: nome, `short_name`, `display: standalone`, `start_url: "/"`, cores de tema/fundo, ícones 192/512 e maskable
- [ ] `apple-touch-icon` 180×180 e meta tags da Apple (status bar, título)
- [ ] Ícone provisório simples (ex.: "DV" sobre a cor da marca), fácil de trocar depois
- [ ] Service worker com Serwist: cache só de assets estáticos; **páginas dinâmicas e `/api` nunca em cache**; página offline simples
- [ ] `overscroll-behavior` ajustado para parecer app nativo

## Critérios de aceite
- No iPhone, "Adicionar à Tela de Início" abre o app em tela cheia, sem a barra do Safari
- Navegar offline mostra a página offline, e não dados antigos

## Depende de
Layout base mobile-first e navegação
EOF

# =====================================================================
# M1 · Lançamentos
# =====================================================================

issue "Categorias: modelo de dados e categorias padrão" "$M1" "feat,db" <<'EOF'
## Objetivo
Tabela de categorias e as categorias iniciais. Ver SPEC §4 (`categories`) e §7.

## Tarefas
- [ ] Schema `categories` + migração (inclui `key` e `archived_at`; índice único parcial de nome)
- [ ] `ensureDefaultCategories(userId)` idempotente, com as categorias do SPEC §7
- [ ] Chamada automática no `pnpm user:create` + script para rodar no usuário existente
- [ ] Queries `listCategories(userId, type)`
- [ ] Componente `<CategoryIcon>` (ícone lucide + cor)

## Critérios de aceite
- Meu usuário tem as categorias padrão
- Rodar o seed duas vezes não duplica nada

## Depende de
Autenticação com Better Auth
EOF

issue "Cadastro, edição e exclusão de lançamentos" "$M1" "feat,db,ui" <<'EOF'
## Objetivo
Registrar entradas e saídas manualmente. Ver SPEC §3, §4 (`transactions`) e §6.

## Tarefas
- [ ] Schema `transactions` + migração com os índices do SPEC
- [ ] Drawer "Novo lançamento" (botão **+**): alterna Saída/Entrada; valor (`<MoneyInput>` com foco automático); descrição; categoria (grade de ícones filtrada pelo tipo); data (hoje por padrão); fixo/variável (só saída); observação
- [ ] Server Actions `create`, `update` e `delete` com Zod; `userId` sempre da sessão
- [ ] Tocar num lançamento abre o mesmo drawer para editar; excluir com confirmação
- [ ] Toasts de sucesso/erro
- [ ] Lista provisória dos últimos lançamentos (para testar; o extrato vem na próxima issue)

## Critérios de aceite
- Criar, editar e excluir funcionam em 390 px
- Valores gravados em centavos
- Uma action nunca altera lançamento de outro usuário

## Depende de
Categorias: modelo de dados e categorias padrão; Formatação de dinheiro e botão de olho
EOF

issue "Extrato com filtros de período" "$M1" "feat,ui,testes" <<'EOF'
## Objetivo
Tela `/extrato` com visão por dia, semana, mês, ano ou período personalizado. Ver SPEC §3.2 e §6.

## Tarefas
- [ ] `src/lib/dates.ts`: `getPeriodRange(period, refDate)` e navegação anterior/próximo, no fuso America/Sao_Paulo, semana começando na segunda. **Com testes** (viradas de mês e ano, fim de semana, fevereiro)
- [ ] Seletor Dia / Semana / Mês / Ano / Personalizado com setas ‹ ›; estado na URL (ex.: `?periodo=mes&data=2026-12-10`, `?de=...&ate=...`)
- [ ] Resumo do período: Entradas, Saídas, Saldo
- [ ] Lista agrupada por dia ("Hoje", "Ontem", "qua., 10 de dez.") com total do dia
- [ ] Item: ícone da categoria, descrição, categoria, valor; ícone discreto para Apple Pay e para recorrente
- [ ] Filtros: tipo, categoria, fixo/variável, sem categoria; busca por descrição
- [ ] Sem paginação por enquanto; "carregar mais" se passar de 200 itens

## Critérios de aceite
- Trocar de período e navegar com as setas mostra os lançamentos corretos
- Recarregar a página mantém o período (URL)

## Depende de
Cadastro, edição e exclusão de lançamentos
EOF

issue "Gerenciar categorias" "$M1" "feat,ui" <<'EOF'
## Objetivo
Criar e ajustar categorias em Ajustes → Categorias.

## Tarefas
- [ ] Lista separada por Saídas e Entradas
- [ ] Criar e editar: nome, ícone (lista curada de ~40 ícones lucide) e cor (paleta do app)
- [ ] Arquivar em vez de excluir (as arquivadas somem dos seletores mas continuam no histórico); permitir desarquivar
- [ ] Impedir nome duplicado entre categorias ativas do mesmo tipo

## Critérios de aceite
- Categoria criada aparece no drawer de lançamento
- Categoria arquivada não aparece no drawer, mas lançamentos antigos continuam mostrando o nome dela

## Depende de
Cadastro, edição e exclusão de lançamentos
EOF

issue "Lançamentos recorrentes" "$M1" "feat,db,testes" <<'EOF'
## Objetivo
Lançamentos que se repetem (aluguel, salário, assinaturas). Ver SPEC §4 (`recurring_rules`) e §8.

## Tarefas
- [ ] Schema `recurring_rules` + migração
- [ ] Ajustes → Recorrentes: criar, editar, pausar/ativar e excluir regras (descrição, tipo, valor, categoria, fixo/variável, frequência semanal/mensal/anual, data de início, data de fim opcional)
- [ ] Função pura de cálculo de ocorrências, **com testes** (dia 31 em mês curto, 29/02, fim da regra)
- [ ] `generateDueRecurring(userId, until)` idempotente (`recurrence_key` único + `last_generated_on`, em transação)
- [ ] `GET /api/cron/recurring` protegido por `CRON_SECRET` + cron diário no `vercel.json`
- [ ] Também chamar a geração quando o app abre (layout autenticado)
- [ ] Lançamentos gerados: `source = recurring`, editáveis e excluíveis individualmente

## Critérios de aceite
- Regra mensal criada hoje com início no mês passado gera as ocorrências que faltam, sem duplicar ao rodar de novo
- Excluir uma ocorrência gerada não faz ela voltar

## Depende de
Cadastro, edição e exclusão de lançamentos; Deploy contínuo na Vercel
EOF

# =====================================================================
# M2 · Apple Pay
# =====================================================================

issue "Tokens de API pessoais" "$M2" "feat,db,segurança" <<'EOF'
## Objetivo
Token para o Atalho do iPhone se autenticar na API. Ver SPEC §4 (`api_tokens`) e §9.

## Tarefas
- [ ] Schema `api_tokens` + migração
- [ ] Ajustes → Tokens de API: gerar (com nome), exibir o token **uma única vez** com botão copiar, listar (nome, prefixo, criado em, último uso), revogar
- [ ] Formato `dvf_` + 32 bytes aleatórios base64url; salvar só o SHA-256
- [ ] Helper `authenticateApiToken(request)` → `userId | null`; atualiza `last_used_at`; recusa revogados
- [ ] Testes do helper

## Critérios de aceite
- Token gerado funciona; após revogar, deixa de funcionar
- O token não aparece no banco nem em logs

## Depende de
Autenticação com Better Auth
EOF

issue "Conversão de valor em texto e normalização de estabelecimento" "$M2" "feat,testes" <<'EOF'
## Objetivo
Funções puras que transformam o que chega do Apple Pay em dados confiáveis. Ver SPEC §5.3 e §5.4.

## Tarefas
- [ ] `parseAmountToCents(input: string | number)` em `src/lib/money.ts`
- [ ] `normalizeMerchant(raw)` em `src/lib/merchant.ts`
- [ ] Testes em tabela cobrindo **todos** os exemplos do SPEC e casos extras (espaço não separável, `R$` colado, sinal de menos, valores absurdos, vazio)

## Critérios de aceite
- Todos os exemplos do SPEC §5.3 e §5.4 passam nos testes
EOF

issue "Categorização automática por estabelecimento" "$M2" "feat,testes" <<'EOF'
## Objetivo
Sugerir a categoria de uma compra a partir do histórico e de regras. Ver SPEC §5.5.

## Tarefas
- [ ] `suggestCategory(userId, merchantNormalized)`: 1) histórico, 2) regras por palavra-chave, 3) `null`
- [ ] Regras em `src/features/categorization/rules.ts`: lista ordenada, casamento por palavra inteira, mapeando para o `key` da categoria (ignorar se a categoria estiver arquivada)
- [ ] Testes das regras (incluindo "mercado livre" ≠ "mercado", "bar" não casar com "barbearia")

## Critérios de aceite
- Estabelecimento já categorizado antes recebe a mesma categoria
- Estabelecimento novo com palavra conhecida recebe a categoria da regra
- Desconhecido fica sem categoria

## Depende de
Conversão de valor em texto e normalização de estabelecimento; Categorias: modelo de dados e categorias padrão
EOF

issue "Endpoint de registro via Apple Pay" "$M2" "feat,api,segurança" <<'EOF'
## Objetivo
`POST /api/transactions/apple-pay`, chamado pelo Atalho do iPhone. Ver SPEC §5.2 (contrato completo).

## Tarefas
- [ ] Route handler seguindo o fluxo do SPEC: token → Zod → valor → normalização → duplicidade (3 min) → categoria → insert → `message`
- [ ] Respostas sempre em JSON com `message` amigável, **inclusive nos erros** (o Atalho mostra esse texto na notificação)
- [ ] Revalidar as telas afetadas após inserir
- [ ] Nunca logar token ou cabeçalho `Authorization`
- [ ] Testes do handler: sucesso, duplicado, token inválido, valor inválido, estabelecimento vazio
- [ ] Exemplo de `curl` no README

## Critérios de aceite
- O `curl` de exemplo cria o lançamento, que aparece no extrato com a categoria sugerida
- Repetir o mesmo `curl` em menos de 3 minutos devolve `duplicate: true`

## Depende de
Tokens de API pessoais; Categorização automática por estabelecimento
EOF

issue "Caixa \"A categorizar\" e reaplicar categoria" "$M2" "feat,ui" <<'EOF'
## Objetivo
Resolver rápido as compras que chegaram sem categoria.

## Tarefas
- [ ] Filtro "Sem categoria" no extrato e contador no cabeçalho/Início
- [ ] Lista "A categorizar": tocar no item e escolher a categoria em um toque
- [ ] Ao categorizar um lançamento com estabelecimento, se houver outros sem categoria do mesmo `merchant_normalized`, perguntar: "Aplicar a outros N lançamentos de <estabelecimento>?"
- [ ] Confirmar que a próxima compra no mesmo lugar já vem com a categoria escolhida

## Critérios de aceite
- Categorizar uma compra resolve as outras do mesmo estabelecimento, se eu aceitar

## Depende de
Endpoint de registro via Apple Pay
EOF

issue "Guia de configuração do Atalho do iOS" "$M2" "docs,pwa" <<'EOF'
## Objetivo
Deixar fácil configurar (e reconfigurar) a automação no iPhone. Ver SPEC §5.1.

## Tarefas
- [ ] `docs/ATALHO-IOS.md`: passo a passo com os nomes do app Atalhos em pt-BR (automação "Transação", "Executar Imediatamente", "Obter Conteúdo do URL", cabeçalhos, corpo JSON, "Obter Valor do Dicionário", "Mostrar Notificação") e como resolver problemas comuns
- [ ] Ajustes → "Atalho do iPhone": URL do endpoint com botão copiar, link para gerar token, passos resumidos e **último registro recebido via Apple Pay** (para confirmar que está funcionando)

## Critérios de aceite
- Seguindo o guia, uma compra real com Apple Pay aparece no extrato e a notificação mostra a mensagem da API

## Depende de
Endpoint de registro via Apple Pay
EOF

# =====================================================================
# M3 · Visão e relatórios
# =====================================================================

issue "Tela Início com resumo do mês" "$M3" "feat,ui" <<'EOF'
## Objetivo
Visão rápida do mês ao abrir o app. Ver SPEC §6.

## Tarefas
- [ ] Cards: Entradas, Saídas e Saldo do mês atual
- [ ] Comparação dos gastos com o **mesmo período** do mês anterior (ex.: "12% a menos que até 10 de nov.")
- [ ] Top 5 categorias de gasto do mês (barras horizontais)
- [ ] Contador "A categorizar" (se houver)
- [ ] Últimos 5 lançamentos + "Ver extrato"
- [ ] Espaço reservado para metas (preenchido na issue de metas)
- [ ] Tudo respeitando o botão de olho

## Critérios de aceite
- Números batem com o extrato do mês

## Depende de
Extrato com filtros de período
EOF

issue "Calendário de gastos por dia" "$M3" "feat,ui" <<'EOF'
## Objetivo
Aba **Calendário** em Relatórios.

## Tarefas
- [ ] Grade do mês (seg → dom), cada dia com o total gasto em formato compacto (ex.: "R$ 85")
- [ ] Intensidade da cor proporcional ao gasto do dia; hoje destacado
- [ ] Navegação entre meses
- [ ] Tocar no dia abre um drawer com os lançamentos daquele dia
- [ ] Respeita o botão de olho

## Critérios de aceite
- Total de cada dia bate com o extrato do dia

## Depende de
Extrato com filtros de período
EOF

issue "Gráfico de entradas x saídas" "$M3" "feat,ui" <<'EOF'
## Objetivo
Aba **Entradas x Saídas** em Relatórios.

## Tarefas
- [ ] Barras agrupadas (entradas/saídas) por mês, com seletor de 6 ou 12 meses, e linha de saldo
- [ ] Modo diário dentro de um mês
- [ ] Tooltip ao tocar, com valores em BRL
- [ ] Com o olho ativo, eixos e tooltips não mostram valores

## Critérios de aceite
- Totais de cada mês batem com o extrato

## Depende de
Extrato com filtros de período
EOF

issue "Relatório mensal por categoria" "$M3" "feat,ui" <<'EOF'
## Objetivo
Aba **Mensal** em Relatórios.

## Tarefas
- [ ] Seletor de mês
- [ ] Totais do mês e divisão fixos x variáveis
- [ ] Gastos por categoria: gráfico de rosca + lista com valor, % do total e variação vs. mês anterior (R$ e %, com seta ↑/↓)
- [ ] Destaque para a categoria com maior aumento
- [ ] Tocar numa categoria abre o extrato filtrado por ela no mês

## Critérios de aceite
- Soma das categorias = total de saídas do mês

## Depende de
Extrato com filtros de período
EOF

# =====================================================================
# M4 · Metas
# =====================================================================

issue "Metas de limite de gasto por categoria" "$M4" "feat,db,ui" <<'EOF'
## Objetivo
Tela `/metas`. Ver SPEC §4 (`budgets`) e §6.

## Tarefas
- [ ] Schema `budgets` + migração
- [ ] Criar, editar e remover meta (categoria de saída + limite mensal)
- [ ] Lista com barra de progresso (gasto no mês / limite), quanto resta e média diária disponível até o fim do mês
- [ ] Estados: ok (< 80%), atenção (80–99%), estourou (≥ 100%), com cores
- [ ] Card na tela Início com as metas em atenção ou estouradas

## Critérios de aceite
- Progresso bate com o gasto da categoria no mês

## Depende de
Tela Início com resumo do mês
EOF

issue "Alerta de meta na resposta do Atalho" "$M4" "feat,api" <<'EOF'
## Objetivo
Avisar na própria notificação do Apple Pay quando a compra aproxima ou estoura uma meta.

## Tarefas
- [ ] Se a categoria sugerida tiver meta, incluir na `message`, ex.: `✅ R$ 25,90 · Padaria São José · Alimentação` + nova linha `⚠️ 85% da meta de Alimentação` (só a partir de 80%)
- [ ] Campo `budget: { limitCents, spentCents, percent } | null` no JSON
- [ ] Testes

## Depende de
Metas de limite de gasto por categoria; Endpoint de registro via Apple Pay
EOF

# =====================================================================
# Backlog
# =====================================================================

issue "Notificações Web Push" "" "feat,pwa,backlog" <<'EOF'
## Ideia
Notificações push do próprio PWA (suportadas no iOS para apps instalados na tela de início): confirmar registro via Apple Pay e avisar metas estouradas. Requer chaves VAPID, tabela de inscrições e permissão do usuário.
EOF

issue "Exportar lançamentos em CSV" "" "feat,backlog" <<'EOF'
## Ideia
Exportar os lançamentos do período filtrado no extrato em CSV (separador `;` e vírgula decimal, para abrir direto no Excel em pt-BR).
EOF

issue "Suporte a mais de um usuário" "" "feat,auth,backlog" <<'EOF'
## Ideia
Permitir outra pessoa (ex.: minha irmã) usar o app com dados separados: cadastro por convite, revisão do isolamento por `user_id` em todas as queries e testes de acesso entre usuários.
EOF

echo ""
echo "✅ Pronto! Abra o board: gh project view $PROJECT_NUMBER --owner $OWNER --web"
