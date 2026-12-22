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
  "buildCommand": "pnpm db:migrate && pnpm build",
  "crons": [{ "path": "/api/cron/recurring", "schedule": "0 6 * * *" }]
}
```

- `regions: ["gru1"]`: as funções rodam em São Paulo, junto do banco (`aws-sa-east-1`). Sem isso, a Vercel usa `iad1` (Washington), e cada consulta atravessaria o continente.
- `fluid: true`: Fluid compute explícito (já é o padrão em projetos novos).
- `buildCommand`: aplica as migrações antes do `next build` (ver [Migrações](#migrações)). Ele substitui o Build Command do painel, que deve ficar no padrão.
- `crons`: o Vercel Cron dos lançamentos recorrentes (ver [Cron dos recorrentes](#cron-dos-recorrentes)).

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
| `BETTER_AUTH_URL`              | `https://<app>.vercel.app`                    | não cadastrar (ver [Better Auth nas previews](#better-auth-nas-previews)) | `http://localhost:3000` |
| `CRON_SECRET`                  | segredo de Production                         | segredo de Preview/Dev                 | segredo de Preview/Dev  |
| `HEALTHCHECKS_RECURRING_URL`   | URL de ping do check (ver [Alertas](#alertas)) | não cadastrar                         | não cadastrar           |
| `HEALTHCHECKS_APPLE_PAY_URL`   | URL de ping do check (ver [Alertas](#alertas)) | não cadastrar                         | não cadastrar           |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1`                                           | `1`                                    | `1`                     |

- **Marque "Sensitive"** em `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `BETTER_AUTH_SECRET` e `CRON_SECRET` (Production e Preview) e nas duas `HEALTHCHECKS_*` (Production): o valor deixa de ser exibido no painel depois de salvo.
- As variáveis valem a partir do **próximo** deploy. Se mudar alguma, faça _Redeploy_ do deploy atual.
- O Vercel Cron só chama Production; o `CRON_SECRET` de Preview serve para testar `/api/cron/*` à mão.
- Os segredos do backup do banco não ficam na Vercel, e sim no GitHub (ver [Backup](#backup)).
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

## Cron dos recorrentes

Os lançamentos recorrentes (SPEC §8) são gerados por um Vercel Cron diário que chama `GET /api/cron/recurring`. A rota gera, para cada usuário com regra ativa, as ocorrências vencidas até **hoje em São Paulo** e marca o dia como feito. Assim, a geração de garantia ao abrir o app não roda de novo naquele dia.

**Horário:** `0 6 * * *` no `vercel.json` é **06:00 UTC = 03:00 em São Paulo** (o Brasil não tem horário de verão desde 2019). O cron da Vercel é sempre em UTC.

- No plano **Hobby**, a Vercel só garante a hora: a chamada pode cair em qualquer minuto entre 06:00 e 06:59 UTC (03:00–03:59 em SP). Não faz diferença aqui, porque "hoje" é calculado em São Paulo na hora da execução.
- **Só roda em Production.** Previews não recebem o cron. Para testar fora de Production, chame a rota à mão (abaixo).
- A rota é pública no `proxy.ts` (`/api/cron`) e se protege sozinha: sem `Authorization: Bearer <CRON_SECRET>`, responde `401`. Se o `CRON_SECRET` não estiver cadastrado no ambiente, **toda** chamada responde `401`, inclusive as da Vercel.

**Conferir as execuções:** no projeto da Vercel, _Observability_ → _Schedules_ → aba **Cron Jobs**. O job `/api/cron/recurring` aparece com o agendamento. Em **View Logs**, os logs de runtime vêm filtrados pelo caminho. Cada execução registra uma linha `[recurring] cron concluído` com `{ date, users, created, failed }`. Erros aparecem como `[recurring] cron: falha ao gerar para um usuário`, seguido de `[recurring] cron concluído com falhas`, ou como `[recurring] cron falhou`. Nos dois casos a rota responde `500`, a execução aparece com erro e chega um alerta (ver [Alertas](#alertas)).

**Disparar à mão** (ex.: o cron falhou, ou para testar logo depois do deploy). A rota é idempotente: rodar de novo não duplica nada.

```bash
# Production: use o CRON_SECRET de Production (não fica no repositório).
curl -i -H "Authorization: Bearer $CRON_SECRET" https://<app>.vercel.app/api/cron/recurring

# Local (`pnpm dev`), com o CRON_SECRET do .env.local:
curl -i -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/recurring
```

Resposta esperada: `200` com `{ "ok": true, "date": "2026-12-14", "users": 1, "created": 0, "failed": 0 }`. `created` conta só os lançamentos novos. `401` = segredo ausente ou errado. `500` com `failed` maior que zero = a geração falhou para algum usuário (os outros foram gerados); `500` só com `{ "ok": false }` = falha geral. Nos dois casos, veja os logs.

- Nas previews, o _Deployment Protection_ barra o `curl` antes de chegar na rota. Teste localmente ou em Production.
- Não deixe o segredo no histórico do terminal: leia com `read -rs CRON_SECRET` (cole e tecle Enter) antes do `curl`, e `unset CRON_SECRET` depois.

## Alertas

Os logs da Vercel no plano Hobby duram só 1 hora, então ninguém fica sabendo de uma falha por eles. Dois serviços externos e gratuitos avisam:

| O que falha                                            | Quem percebe  | Onde chega o alerta                                  |
| ------------------------------------------------------ | ------------- | ---------------------------------------------------- |
| App ou banco fora do ar (`/api/health`)                | UptimeRobot   | e-mail da conta + push no app do UptimeRobot         |
| Cron dos recorrentes falhou **ou não rodou**           | Healthchecks.io, check dos recorrentes | e-mail cadastrado no Healthchecks.io |
| Geração dos recorrentes ao abrir o app falhou          | Healthchecks.io, check dos recorrentes | e-mail cadastrado no Healthchecks.io |
| Apple Pay: erro 500 ao registrar ou ao buscar a meta   | Healthchecks.io, check do Apple Pay    | e-mail cadastrado no Healthchecks.io |
| Apple Pay: token bloqueado pelo rate limit (`429`)      | Healthchecks.io, check do Apple Pay    | e-mail cadastrado no Healthchecks.io |
| Backup do banco falhou **ou não rodou**                | Healthchecks.io, check do backup (ver [Backup](#backup)) | e-mail cadastrado no Healthchecks.io |

- O app avisa o Healthchecks.io com um `POST` na URL do check (sucesso) ou na mesma URL + `/fail` (falha). O código fica em `src/lib/alerts.ts`.
- O corpo do aviso traz o que falhou, o nome do erro e, se for do banco, o código, a tabela e a restrição. A mensagem do erro não vai, porque pode conter valores. Para ver o corpo: check → lista de eventos (_Log_) → clique no evento.
- O alerta sai quando o check **muda de estado**. Falhas seguidas não repetem o e-mail: enquanto o check estiver em alerta, novas falhas só aparecem na lista de eventos. O sucesso seguinte volta o check ao normal.
- `ConnectionError` no corpo é falha de conexão com o banco (ex.: Neon fora do ar ou host errado na `DATABASE_URL`), e não um erro da consulta. O código diz o motivo quando ele é conhecido; `WEBSOCKET_ERROR` é a falha genérica do driver do Neon.
- Recusas do Apple Pay com 400 e 401 não alertam, porque a notificação do iPhone já diz o motivo. Erros ao criar, editar ou excluir uma regra também não, porque aparecem na tela.
- O `429` do Apple Pay alerta, porque pode ser um token vazado. O aviso sai só na primeira chamada recusada de cada janela (do minuto ou do dia) e diz só qual limite foi atingido, sem token, prefixo, id nem valores. A próxima compra registrada volta o check ao normal.
- Se o próprio aviso falhar, a rota responde normalmente e o log mostra uma linha `[alerts]`.

### Healthchecks.io

1. Crie a conta em <https://healthchecks.io> (plano grátis) e confira em _Integrations_ se o seu e-mail está cadastrado e verificado.
2. Crie o check **Recorrentes**, com agendamento _Simple_:
   - **Period: 1 dia.** O cron roda uma vez por dia.
   - **Grace Time: 2 horas.** No Hobby, o cron cai em qualquer minuto entre 06:00 e 06:59 UTC, então duas execuções normais podem ficar quase 25 h separadas. A margem cobre isso com folga. Se o cron não rodar, o alerta chega cerca de 26 h depois do último aviso.
3. Crie o check **Apple Pay**, também _Simple_, com **Period e Grace Time no máximo: 365 dias cada**.
   - Compras não são periódicas: dias ou semanas sem usar o Apple Pay são normais e **não podem virar alerta**. O Healthchecks.io sempre exige um período, e o maior possível faz com que, na prática, ele só alerte ao receber uma falha explícita (`/fail`).
   - Cada compra registrada reinicia a contagem. O silêncio só viraria alerta depois de cerca de 2 anos sem nenhuma compra pelo Atalho.
   - Se a tela não deixar chegar a 365 dias, use o maior valor que ela aceitar.
4. Nos dois checks, confirme que a integração de e-mail está ligada.
5. Na Vercel, cadastre a URL de ping de cada check (`https://hc-ping.com/<uuid>`, sem `/fail`), **só em Production** e como _Sensitive_, e faça _Redeploy_:
   - `HEALTHCHECKS_RECURRING_URL`: check Recorrentes
   - `HEALTHCHECKS_APPLE_PAY_URL`: check Apple Pay

As URLs são secretas: quem as tem consegue mandar avisos falsos. Sem as variáveis (local, previews e CI), o app não avisa nada.

**Testar.** Leia a URL com `read -rs PING_URL` (cole e tecle Enter), para ela não ficar no histórico, e faça nos dois checks:

```bash
curl -fsS -X POST -d "teste de falha" "$PING_URL/fail" # deve chegar o e-mail de falha
curl -fsS -X POST "$PING_URL"                          # o check volta ao normal
unset PING_URL
```

Depois, dispare o cron à mão em Production (ver [Cron dos recorrentes](#cron-dos-recorrentes)): o check Recorrentes deve receber um evento de sucesso. O check do Apple Pay recebe o dele na próxima compra registrada.

### UptimeRobot

1. Crie a conta em <https://uptimerobot.com> (plano grátis), instale o app no iPhone, entre na conta e permita as notificações.
2. Crie um monitor do tipo HTTP(s):
   - URL: `https://<app>.vercel.app/api/health`
   - Intervalo: **30 minutos**
   - Alertas: e-mail e push do app
3. Confira se o monitor fica _Up_. O plano grátis usa `HEAD`, que o Next responde pelo `GET` da rota, com o mesmo status: `200` se o banco responde, `503` se não.

**Não diminua o intervalo no plano Free do Neon.** Cada verificação acorda o banco, que só suspende depois de 5 minutos parado. A cada 5 minutos ele quase não dormiria e gastaria perto de 180 CU-h por mês, com um limite de 100 (contas com 0,25 CU); ao atingir o limite, o banco para até o mês seguinte. A cada 30 minutos são cerca de 30 CU-h. Em troca, uma queda pode levar até 30 minutos para ser notada.

### Recebi um alerta. E agora?

| Alerta                        | O que fazer                                                                                                                                                                       |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UptimeRobot: `/api/health`    | Abra a URL. `503`: veja o status e o consumo do Neon. Sem resposta: veja o último deploy na Vercel.                                                                                |
| Recorrentes, com evento de falha | Leia o corpo do evento. Corrigida a causa, dispare o cron à mão: ele é idempotente e, dando certo, volta o check ao normal.                                                     |
| Recorrentes, sem evento       | O cron não rodou ou recebeu `401`. Confira _Cron Jobs_ na Vercel e o `CRON_SECRET`.                                                                                               |
| Apple Pay                     | Leia o corpo do evento. `falha ao registrar`: a compra não entrou, lance à mão. `falha ao buscar a meta`: a compra entrou, só faltou o alerta da meta. `token bloqueado pelo limite` (por minuto ou diário): se não foi você, revogue o token em Ajustes e gere outro. |
| Backup                        | Veja [Se o backup falhar](#se-o-backup-falhar).                                                                                                                                   |

## Backup

Todo dia, às 04:30 de São Paulo, o workflow [`backup.yml`](../.github/workflows/backup.yml) copia o banco de Production para um bucket privado no Backblaze B2, criptografado, e mantém as **últimas 90 cópias**. A lógica fica em [`scripts/backup-db.sh`](../scripts/backup-db.sh).

**Por que não basta o Neon:** no plano Free (o nosso), a restauração do próprio Neon volta **no máximo 6 horas**, com até 1 GB de mudanças no período. Há 1 snapshot manual e nenhum agendado ([planos do Neon](https://neon.com/docs/introduction/plans), conferido em 21/12/2026). Um erro notado no dia seguinte já não teria volta. Para algo que aconteceu há menos de 6 horas, a restauração do Neon continua sendo o caminho mais rápido.

- **O que vai:** estrutura e dados, inclusive usuários, senhas (hash), tokens de API (hash) e o controle de migrações. Os dados de `session`, `verification`, `rate_limit` e `api_token_rate_limits` ficam de fora: depois de restaurar, é só logar de novo.
- **Quem lê:** só quem tem a chave privada do `age`, que não está no GitHub nem no Backblaze.
- **O repositório é público, e os logs do Actions também.** O script não mostra host, tamanho nem contagem de linhas. Nunca publique o dump como artefato do Actions.
- As execuções manuais contam nas 90 cópias.

### Chave do age

O backup é criptografado com um par de chaves. A **pública** (`age1...`) só criptografa e fica no GitHub. A **privada** (`AGE-SECRET-KEY-1...`) é a única que abre os backups.

> **Sem a chave privada, os backups são inúteis.** Ninguém consegue recuperá-la: nem o GitHub, nem o Backblaze, nem o `age`. Se ela se perder, todas as cópias já feitas estão perdidas.

**Gerar** (uma vez), no Git Bash e fora da pasta do projeto:

```bash
winget install --id FiloSottile.age --exact   # depois, abra um terminal novo
cd ~
age-keygen -pq=false -o backup-age-key.txt    # mostra a chave pública (age1..., 62 caracteres)
```

O `-pq=false` é necessário: sem ele, as versões novas do `age` geram uma chave pós-quântica (`age1pq...`), que o `age` do Ubuntu usado no GitHub Actions não aceita. A chave clássica funciona em qualquer versão. Ao abrir um backup, o `age` novo mostra um aviso sobre computadores quânticos; pode ignorar.

**Guardar** o conteúdo inteiro do `backup-age-key.txt` em **dois lugares**:

1. No gerenciador de senhas, com o nome "DV Finance: chave do backup (age)".
2. Numa cópia offline: papel impresso ou um pendrive guardado em casa. Ela cobre a perda do acesso ao gerenciador.

Antes de apagar o arquivo, confira a cópia do gerenciador: cole-a num arquivo novo e rode `age-keygen -y <arquivo>`. Tem que aparecer a mesma chave pública. Depois, apague os dois arquivos.

Não guarde a chave privada no GitHub, no Backblaze, na Vercel nem no `.env.local`.

**Trocar a chave** (vazou, ou por precaução): gere outro par, atualize a variável `BACKUP_AGE_RECIPIENT` e rode o workflow. As cópias antigas continuam precisando da **chave antiga**; guarde-a até a última delas sair da retenção (cerca de 90 dias). Se a antiga vazou, apague do bucket as cópias feitas com ela.

### Configurar

Faça tudo **antes** do merge do workflow. Sem os segredos, a execução diária falha.

**1. Usuário só de leitura no Neon.** Gere uma senha com o comando de [Gerando os segredos](#gerando-os-segredos). No console do Neon, em _SQL Editor_, com a branch `main` selecionada:

```sql
CREATE ROLE backup_reader WITH LOGIN PASSWORD '<senha gerada>';
GRANT pg_read_all_data TO backup_reader;
ALTER ROLE backup_reader SET default_transaction_read_only = on;
```

O `pg_read_all_data` cobre também as tabelas que forem criadas depois. Crie pelo SQL Editor, e não pela tela _Roles_: os usuários criados na tela recebem `neon_superuser`, que também escreve.

A connection string do backup é a **direta** da `main` (_Connect_, com _Connection pooling_ desligado), trocando o usuário e a senha:

```
postgresql://backup_reader:<senha>@ep-....sa-east-1.aws.neon.tech/neondb?sslmode=require
```

**2. Bucket no Backblaze B2.** Crie a conta em <https://www.backblaze.com/sign-up/cloud-storage> (10 GB grátis, sem cartão) e ligue a verificação em duas etapas. Em _Buckets_ → _Create a Bucket_:

- Arquivos: **Private**
- Default Encryption: **Enable**
- Object Lock: **Disable** (ele impediria a retenção de apagar)
- Lifecycle: deixe o padrão. Quem apaga as cópias antigas é o script.

Anote o nome do bucket e o _Endpoint_ (`s3.<região>.backblazeb2.com`).

**3. Chave de aplicação restrita.** A tela do Backblaze só oferece tipos prontos ("Read and Write" etc.). Para dar apenas enviar, listar e apagar, sem baixar, use o CLI:

```bash
pip install b2
b2 account authorize        # pede o keyID e a chave mestra (tela Application Keys)
b2 key create --bucket <bucket> dv-finance-backup listFiles,writeFiles,deleteFiles
b2 account clear            # tira a chave mestra desta máquina
```

O `key create` mostra o keyID e a chave, **uma única vez**. A chave mestra não vai para lugar nenhum além desse comando.

**4. Check no Healthchecks.io.** Crie o check **Backup**, _Simple_, com **Period de 1 dia** e **Grace Time de 6 horas** (o agendamento do GitHub pode atrasar). Confirme que a integração de e-mail está ligada.

**5. Environment no GitHub.** Em _Settings → Environments → New environment_, crie `backup`. Em _Deployment branches and tags_, escolha _Selected branches and tags_ e adicione só `main`: assim, um workflow alterado em outra branch não lê os segredos. Depois cadastre os valores; cada comando pede o valor, que não fica no histórico:

```bash
gh secret set BACKUP_DATABASE_URL --env backup     # passo 1
gh secret set B2_ENDPOINT --env backup             # https://s3.<região>.backblazeb2.com
gh secret set B2_BUCKET --env backup
gh secret set B2_KEY_ID --env backup               # passo 3
gh secret set B2_APPLICATION_KEY --env backup      # passo 3
gh secret set HEALTHCHECKS_BACKUP_URL --env backup # passo 4, sem /fail
gh variable set BACKUP_AGE_RECIPIENT --env backup  # chave PÚBLICA, age1...
```

Nada disso vai para a Vercel nem para o `.env.local`.

**6. Primeira execução.** Depois do merge, em _Actions → Backup → Run workflow_ (branch `main`). Confira:

- a execução termina verde;
- o arquivo `dv-finance-<data>.dump.age` aparece no bucket;
- o check Backup recebe um evento de sucesso.

Em seguida, faça o [teste de restauração](#teste-de-restauração). Um backup que nunca foi restaurado ainda não é garantia.

### Teste de restauração

Faça **a cada 3 meses** (deixe um lembrete recorrente no calendário) e sempre que trocar a chave do `age` ou a versão do Postgres. Leva poucos minutos e não toca em Production. Precisa do Docker Desktop aberto e do `age`.

1. **Gere uma cópia agora:** _Actions → Backup → Run workflow_. Assim a comparação do passo 7 fica exata.
2. **Baixe a cópia:** no Backblaze, _Browse Files_ → bucket → o `dv-finance-….dump.age` mais recente → _Download_.
3. **Recupere a chave privada** do gerenciador de senhas, num arquivo temporário `backup-age-key.txt` ao lado do backup. Num teste sim, outro não, use a **cópia offline**, para saber que ela também funciona.
4. **Crie a branch temporária no Neon:** _Branches → Create branch_, nome `restore-test`, a partir da `main`. Se a tela oferecer expiração automática, escolha 1 dia. Nessa branch, crie o banco vazio `restore_test` (_Databases → Add database_).
5. **Copie a conexão direta** da branch `restore-test`, banco `restore_test`, com _Connection pooling_ desligado. **Confira que o host é diferente do de Production.**
6. **Restaure**, no Git Bash, na pasta do arquivo baixado:

   ```bash
   set -o pipefail
   read -rs RESTORE_URL && export RESTORE_URL   # cole a conexão e tecle Enter

   age -d -i backup-age-key.txt dv-finance-<data>.dump.age |
     docker run --rm -i -e RESTORE_URL postgres:18-alpine sh -c \
       'pg_restore --no-owner --no-acl --no-comments --exit-on-error --dbname="$RESTORE_URL"' &&
     echo "restauração concluída"
   ```

   O dump aberto não passa pelo disco. Tem que aparecer `restauração concluída`, sem erros antes.

7. **Compare.** No _SQL Editor_, na branch `restore-test`, rode a consulta no banco `restore_test` e depois no `neondb` (a cópia de Production que veio com a branch):

   ```sql
   SELECT
     (SELECT count(*) FROM "user") AS users,
     (SELECT count(*) FROM transactions) AS transactions,
     (SELECT sum(amount_cents) FROM transactions) AS total_cents,
     (SELECT max(created_at) FROM transactions) AS last_transaction,
     (SELECT count(*) FROM categories) AS categories,
     (SELECT count(*) FROM recurring_rules) AS recurring_rules,
     (SELECT count(*) FROM budgets) AS budgets,
     (SELECT count(*) FROM api_tokens) AS api_tokens,
     (SELECT count(*) FROM drizzle.__drizzle_migrations) AS migrations;
   ```

   Os números têm que ser iguais. A única diferença aceitável é um lançamento feito entre os passos 1 e 4.

8. **Limpe:** apague a branch `restore-test` no Neon, o backup baixado e o `backup-age-key.txt`, e rode `unset RESTORE_URL`. A branch e o backup têm dados reais.

### Restaurar de verdade

Restaure sempre num **banco novo e vazio**, nunca por cima do atual: se algo der errado, o banco antigo continua lá.

1. Se o Neon ainda funciona, crie um banco vazio na branch `main` (ex.: `neondb_restored`). Se o projeto se perdeu, crie outro, com Postgres 18 ou mais novo e em `aws-sa-east-1`.
2. Escolha a cópia **anterior** ao problema e siga os passos 2, 3 e 6 do teste, com a conexão direta do banco novo. Rode a consulta do passo 7 e confira se os números fazem sentido.
3. Na Vercel, em Production, troque `DATABASE_URL` (com pooler) e `DATABASE_URL_UNPOOLED` (direta) para o banco novo e faça _Redeploy_. O build aplica as migrações que faltarem.
4. Confira o `/api/health`, faça login e veja o extrato. Lançamentos feitos depois da cópia precisam ser refeitos à mão; os recorrentes voltam sozinhos.
5. Atualize o segredo `BACKUP_DATABASE_URL` para o banco novo (num projeto novo, crie antes o `backup_reader`) e rode o workflow.
6. Só apague o banco antigo depois de alguns dias.

### Se o backup falhar

O log em _Actions → Backup_ diz a etapa que falhou.

| Sintoma                                              | Causa provável                                                                                                                                        |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `variável … não definida`                            | Segredo ou variável ausente no environment `backup`.                                                                                                  |
| `falha no pg_dump` com `server version mismatch`     | O Neon está num Postgres mais novo que o `POSTGRES_IMAGE` do script. Suba a versão da imagem no script e nos comandos desta seção.                      |
| `falha no pg_dump` com `password authentication`     | Senha do `backup_reader` errada, ou o usuário não existe na `main`.                                                                                    |
| Erro do `age` (`malformed recipient` ou `pq plugin`) | `BACKUP_AGE_RECIPIENT` incompleta, ou chave pós-quântica (`age1pq...`). Gere com `-pq=false`.                                                          |
| `AccessDenied` no envio ou na retenção               | Chave do B2 sem `listFiles`, `writeFiles` ou `deleteFiles`, ou de outro bucket.                                                                        |
| Alerta sem nenhuma execução no GitHub                | O GitHub desliga agendamentos de repositório público após 60 dias sem atividade. Religue em _Actions → Backup → Enable workflow_ e rode uma vez à mão. |

## pnpm e Corepack

- Sem Corepack, a Vercel escolhe o pnpm pelo `lockfileVersion` do `pnpm-lock.yaml`: o nosso é `9.0`, que vira pnpm 9 ou 10, diferente do `pnpm@12.28.0` usado no local e no CI.
- O jeito oficial de fixar a versão é o Corepack: com `ENABLE_EXPERIMENTAL_COREPACK=1` no projeto, a Vercel usa o campo `packageManager` do `package.json`. A Vercel não oferece outra opção (sobrescrever o Install Command continua usando a versão do lockfile).
- A documentação da Vercel ainda marca o Corepack como experimental. O Node 24 ainda traz o Corepack (o Node deixou de incluí-lo a partir da versão 25). **Ao trocar o `engines.node` para 26+, confira de novo** se o build continua usando o pnpm certo.
- Para conferir: no log do build, o `pnpm install` termina com `Done in …s using pnpm v12.28.0`.
- Se o install falhar com `Cannot find matching keyid`, veja o erro "Corepack cannot find matching keyid" na documentação da Vercel.

## Better Auth nas previews

Nas previews, cada deploy tem uma URL diferente, então não dá para fixar `BETTER_AUTH_URL`. A URL base é decidida em `src/lib/auth-url.ts` (SPEC §2, §9, §11):

| Ambiente           | URL base do Better Auth                                                                 |
| ------------------ | --------------------------------------------------------------------------------------- |
| Production / local | `BETTER_AUTH_URL`, fixa                                                                 |
| Preview            | o host da requisição, **só se** for `VERCEL_BRANCH_URL` ou `VERCEL_URL` daquele deploy |

- Nas previews, o Better Auth usa o `baseURL` dinâmico (`allowedHosts`) com exatamente esses dois hosts, que também passam a ser as únicas origens confiáveis (`trustedOrigins`). Qualquer outro host cai no `fallback` (a URL da branch).
- **Nunca** se libera `*.vercel.app` inteiro, porque qualquer projeto de qualquer pessoa usa esse domínio. Há um teste garantindo isso.
- Depende das _System Environment Variables_ ligadas (passo 5 da primeira configuração).
- O preview usa o banco `dev`: o login é o mesmo usuário que você criou localmente.
- Nas previews a passkey (Face ID) fica desligada: veja a próxima seção.

## Passkeys (Face ID)

O login com Face ID / Touch ID usa passkeys (WebAuthn), pelo plugin `@better-auth/passkey` (SPEC §9, #75). A senha continua valendo sempre.

### Onde funciona

Uma passkey fica presa a um domínio, o `rpID`. O app usa como `rpID` o host do `BETTER_AUTH_URL`, e como origem aceita só a origem dele (`src/lib/passkey-config.ts`):

| Ambiente   | `BETTER_AUTH_URL`          | `rpID`             | Passkey                |
| ---------- | -------------------------- | ------------------ | ---------------------- |
| Production | `https://<app>.vercel.app` | `<app>.vercel.app` | funciona               |
| Local      | `http://localhost:3000`    | `localhost`        | funciona               |
| Preview    | não cadastrada             | —                  | desligada (só a senha) |

- **Por que não nas previews:** cada deploy de preview tem um host próprio (`VERCEL_URL` e `VERCEL_BRANCH_URL`), todos sob `vercel.app`. O `vercel.app` está na [Public Suffix List](https://publicsuffix.org/), então o navegador não aceita ele como `rpID` comum a todos. Uma passkey cadastrada num preview só valeria naquele host, e o banco `dev` (o mesmo do localhost) ficaria com passkeys que não funcionam em nenhum outro lugar. Por isso, nas previews, o botão "Entrar com Face ID" não aparece, Ajustes → Passkeys explica que ali só vale a senha e o servidor recusa as cerimônias (`origin: []`).
- **Local:** `localhost` é aceito pelo navegador mesmo sem HTTPS. Abra pelo `http://localhost:3000`, não pelo IP da máquina na rede (ex.: `192.168.0.10:3000`): ali o host não bate com o `rpID` e a passkey falha. Para testar no iPhone de verdade, use Production. No Chrome do computador, dá para simular um autenticador em DevTools → _More tools_ → _WebAuthn_.
- **Passkeys de Production e do local são separadas:** uma passkey criada no localhost não entra em Production, e vice-versa.

### Trocar o domínio invalida as passkeys

Se o endereço de Production mudar (outro `*.vercel.app` ou um domínio próprio) e o `BETTER_AUTH_URL` for atualizado, **todas as passkeys cadastradas deixam de funcionar**: elas continuam presas ao domínio antigo. Não há como migrá-las. Depois da troca:

1. Entre com e-mail e senha no endereço novo.
2. Em Ajustes → Passkeys, remova as antigas e cadastre de novo em cada aparelho.
3. No iPhone, apague a passkey antiga em Ajustes → Senhas, para ela não aparecer mais.

Manter o domínio antigo apontando para o app não resolve: a passkey só funciona no domínio exato em que foi criada.

### No iPhone (app instalado)

- O app instalado na tela de início roda na mesma origem do Safari, então a mesma passkey vale nos dois. Ela fica nas Chaves do iCloud e aparece também nos outros aparelhos Apple da mesma conta.
- **Cadastrar:** Ajustes → Passkeys → **Cadastrar passkey** → confirme o nome → **Cadastrar** → Face ID. Por segurança, só uma sessão aberta há menos de 24 horas pode cadastrar. Se a sessão for mais antiga, a tela mostra **Entrar de novo com a senha**, que sai e volta para Ajustes → Passkeys depois do login.
- **Entrar:** na tela de login, **Entrar com Face ID**. Se a passkey falhar ou for cancelada, a mensagem oferece a senha.
- **Remover:** Ajustes → Passkeys → **Remover**. Ela deixa de entrar na hora, mas continua no iPhone (Ajustes → Senhas) até ser apagada lá. Tentar entrar com ela mostra "Essa passkey não está mais cadastrada".
- **Trocar a senha** (`pnpm user:password`) encerra as sessões, mas não apaga as passkeys.

## Criando o usuário em Production

O cadastro público é desabilitado (a API recusa `sign-up`). O usuário é criado pelo script `pnpm user:create`, que por padrão usa o `.env.local` (Neon `dev`). Para Production, ele lê as variáveis de um **arquivo temporário** passado em `--env-file`.

Use o nome `.env.prod-admin`: o Next.js **não** carrega esse arquivo sozinho (ele só lê `.env`, `.env.local`, `.env.<ambiente>` e `.env.<ambiente>.local`), então um `pnpm dev` ou `pnpm build` local nunca aponta para Production por acidente. Não use `.env.production.local`, que o `next build` carrega. O `.gitignore` já ignora qualquer `.env*`.

1. **Confira que a migração está em Production:** o deploy da `main` com a migração das tabelas de autenticação terminou com sucesso.
2. **Pegue a connection string de Production** no console do Neon: branch `main` → _Connect_ → versão **com pooler** (host com `-pooler`). Na Vercel ela está marcada como _Sensitive_ e não aparece mais.
3. **Crie o arquivo `.env.prod-admin`** na raiz do projeto, só com o necessário:

   ```bash
   # Temporário: apague logo depois de usar.
   DATABASE_URL=postgresql://...-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require
   ```

   O script não precisa do `BETTER_AUTH_SECRET`: ele só gera o hash da senha e grava pelo adapter do Better Auth. Assim o segredo de Production não sai da Vercel. (Um aviso do Better Auth sobre a URL base ausente pode aparecer; pode ignorar.)

4. **Rode o script:**

   ```bash
   pnpm user:create --env-file .env.prod-admin
   ```

   Ele pede nome, e-mail e senha (a senha não aparece na tela) e, antes de gravar, mostra o **host do banco** (sem usuário nem senha), o nome e o e-mail, e pede confirmação (`s/N`). **Confira se o host é o da branch `main`** (o endpoint `ep-...` de Production, diferente do `.env.local`). Qualquer resposta diferente de `s` cancela sem gravar nada.

   As variáveis do arquivo têm prioridade sobre as que estiverem definidas no terminal. Se o arquivo não existir, o próprio Node para com `node: .env.prod-admin: not found`.

5. **Confira o login em Production:** abra `https://<app>.vercel.app`, você deve ser levado para `/login`. Entre com o e-mail e a senha recém-criados e confirme que a tela inicial mostra "Olá, <nome>!".
6. **Apague o arquivo:**

   ```bash
   rm .env.prod-admin
   ```

   E confira que não sobrou nada: `git status` não deve mostrar o arquivo (ele é ignorado), e `ls -a | grep prod-admin` não deve listar nada.

Se o script disser que o e-mail já existe, o usuário já foi criado antes: não há nada a fazer. Para trocar a senha, veja a próxima seção.

O script também cria as **categorias padrão** do usuário (SPEC §7) e mostra quantas foram criadas.

## Trocando a senha em Production

Não há "esqueci a senha" no app. A senha é trocada pelo script `pnpm user:password`, com o mesmo arquivo temporário `.env.prod-admin` da seção anterior (passos 2 e 3):

```bash
pnpm user:password --env-file .env.prod-admin
```

Ele pede o e-mail e a nova senha duas vezes (sem mostrar na tela). Antes de gravar, mostra o **host do banco**, o nome e o e-mail do usuário encontrado e pede confirmação (`s/N`). **Confira se o host é o da branch `main`.** Ao confirmar, ele grava o hash da nova senha e **encerra todas as sessões** do usuário: cada aparelho (inclusive o iPhone) precisa logar de novo. Os tokens de API do Atalho continuam valendo.

Se o e-mail não existir ou o usuário não tiver login por senha, o script para sem alterar nada. Apague o `.env.prod-admin` no fim.

## Categorias padrão para usuários que já existiam

Usuários criados antes da issue #8 não têm as categorias padrão. Depois que o deploy da `main` com a migração `0002_categories` terminar, rode o seed em Production, com o mesmo arquivo temporário `.env.prod-admin` da seção anterior:

```bash
pnpm categories:seed --env-file .env.prod-admin
```

Ele mostra o **host do banco** e quantos usuários existem, e pede confirmação (`s/N`). Para cada usuário, só cria as categorias que faltam: rodar de novo não duplica nada (a segunda execução mostra `0 categoria(s) inserida(s)`), e categorias arquivadas não são recriadas. Apague o `.env.prod-admin` no fim.

## Rate limit do login

O Better Auth limita as requisições a `/api/auth/*` por IP: 3 a cada 10 s no login (`/sign-in/*`) e 100 a cada 10 s no resto. Passando do limite, a API responde `429` e a tela de login mostra "Muitas tentativas seguidas. Aguarde alguns segundos e tente de novo."

- **Onde fica a contagem:** na tabela `rate_limit` do banco (`rateLimit.storage: "database"` em `src/lib/auth.ts`), compartilhada por todas as instâncias da Vercel. Na memória, cada instância teria a própria contagem e o limite seria furado.
- **Quando vale:** só com `NODE_ENV=production`, ou seja, em Production e nas previews. No `pnpm dev` fica desligado.
- **IP do cliente:** o Better Auth lê o `x-forwarded-for` e só confia nele quando traz **um único** endereço. A Vercel preenche esse cabeçalho com o IP público do cliente e o sobrescreve, para impedir que o cliente forje outro ([Request headers](https://vercel.com/docs/headers/request-headers)). Por isso não há configuração de `advanced.ipAddress`. Se um dia houver um proxy na frente da Vercel (ex.: Cloudflare), revise: o `x-forwarded-for` passa a vir com mais de um IP e o Better Auth ignora o cabeçalho.
- **Sinal de problema:** se o Better Auth não conseguir descobrir o IP, ele registra nos _Logs_ o aviso `Rate limiting could not determine a client IP` e passa a usar um único contador para todo mundo (logins de aparelhos diferentes somam no mesmo limite).

Para conferir em Production: na tela de login, erre a senha 4 vezes seguidas, em menos de 10 s. As três primeiras mostram "E-mail ou senha incorretos."; a quarta mostra "Muitas tentativas seguidas...". Depois de uns 10 s, o login com a senha certa funciona.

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
| Cron dos recorrentes com `401` nos logs              | `CRON_SECRET` ausente em Production, ou cadastrado depois do último deploy (faça _Redeploy_). |
| "Entrar com Face ID" não aparece                     | Preview (desligado de propósito) ou navegador sem WebAuthn. Veja [Passkeys](#passkeys-face-id). |
| Face ID falha com "não funciona neste endereço"      | O host não é o do `BETTER_AUTH_URL` (ex.: IP da rede local, domínio trocado). Veja [Passkeys](#passkeys-face-id). |
