# Atalho do iPhone: registro automático via Apple Pay

Uma automação do app **Atalhos** do iOS dispara a cada compra com Apple Pay e envia o valor, o estabelecimento e o cartão para o DV Finance. O app registra o gasto, sugere a categoria e devolve uma mensagem que o Atalho mostra numa notificação.

O contrato do endpoint está em [`SPEC.md` §5.2](SPEC.md#52-contrato-do-endpoint). O resumo destes passos também aparece no app, em **Ajustes → Atalho do iPhone**, para seguir no próprio iPhone. Ao mudar um, atualize o outro (`src/features/shortcut/components/shortcut-steps.tsx`).

> Os nomes das ações e variáveis abaixo são os do iOS em português e podem variar um pouco conforme a versão do sistema.

## Antes de começar

Você vai precisar de duas coisas, as duas em **Ajustes** no DV Finance:

1. **URL do endpoint**, em **Ajustes → Atalho do iPhone**, com botão **Copiar URL**. Ela termina em `/api/transactions/apple-pay`.
   - Configure pelo app de **produção**. Se a tela mostrar "Esta é uma URL de teste", você está em `localhost` ou numa preview, e o Atalho registraria as compras no banco de desenvolvimento.
2. **Token de API**, em **Ajustes → Tokens de API → Novo token** (ex.: nome "Atalho iPhone"). Ele aparece **uma única vez**. Gere quando chegar no passo do cabeçalho (2.4) e não feche a tela do token antes de colar no Atalho.

## 1. Criar a automação

1. Abra o app **Atalhos**, vá na aba **Automação** e toque em **+** (ou **Nova Automação**).
2. Escolha **Carteira**.
3. Escolha os cartões da Carteira que devem ser registrados. Deixe as demais opções como estão, para valer em qualquer compra.
4. Marque **Executar Imediatamente**. Sem isso, o iPhone pede confirmação a cada compra.
5. Desligue **Notificar Quando Executado**. Senão chegam duas notificações: a do iOS e a do DV Finance.
6. Toque em **Seguinte** e escolha **Criar Novo Atalho**.

Na lista de automações, ela aparece como "Quando eu aproximar um dos N cartões…". No atalho, a primeira linha é "Receber transação como entrada": é dessa entrada que saem as variáveis do passo 2.

## 2. Enviar a compra para o DV Finance

1. Adicione a ação **Obter Conteúdo do URL**. No atalho, ela aparece como "Obter conteúdo de [URL]".
2. No lugar de **URL**, cole a URL do endpoint.
3. Toque na seta da ação para ver mais opções e mude **Método** para `POST`.
4. Em **Cabeçalhos**, toque em **Adicionar novo cabeçalho**:

   | Chave           | Texto                                                   |
   | --------------- | ------------------------------------------------------- |
   | `Authorization` | `Bearer dvf_…` (a palavra `Bearer`, um espaço e o token) |

5. Em **Pedir Corpo**, escolha **JSON** e adicione três campos do tipo **Texto**:

   | Chave      | Valor (variável da **Entrada do Atalho**) |
   | ---------- | ----------------------------------------- |
   | `amount`   | **Valor**                                 |
   | `merchant` | **Comerciante**                           |
   | `card`     | **Cartão ou Tíquete** (opcional)          |

   Para cada campo:

   1. Digite a chave (ex.: `amount`) no campo da esquerda.
   2. Toque no placeholder **Texto**, à **direita** da chave. Não insira a variável com o cursor ainda no campo da chave.
   3. Escolha **Entrada do Atalho** na barra acima do teclado, toque nela de novo e escolha o item (**Valor**, **Comerciante** ou **Cartão ou Tíquete**).

   No final, cada linha deve ter a chave em texto à esquerda e a bolinha da variável à direita: `amount` | **Valor**. Se a bolinha ficar grudada na chave (`amount` **Valor** à esquerda e **Texto** vazio à direita), o app responde `⚠️ Valor não informado.`.

O cabeçalho `Content-Type: application/json` é enviado sozinho quando o corpo é JSON.

### E a data da compra?

Não envie: sem `occurredAt`, o app usa o momento em que recebeu a compra, que na prática é o da compra. Se um dia quiser enviar, o endpoint só aceita ISO 8601 com segundos e fuso (ex.: `2026-12-10T14:30:00-03:00`). Confira o formato que o iOS gera (a ação **Formatar Data** com formato ISO 8601 e hora incluída costuma servir) e teste antes, porque uma data em outro formato faz a compra ser recusada com `⚠️ Data inválida`.

## 3. Mostrar a confirmação

1. Adicione a ação **Obter Valor do Dicionário**. No atalho, ela deve ficar como "Obter [Valor] para [`message`] em [Conteúdos do URL]".
2. Adicione a ação **Mostrar Notificação** com a variável **Valor do Dicionário**.
3. Toque em **OK** para salvar a automação.

A automação fica assim:

```text
Quando eu aproximar um dos N cartões… · Executar Imediatamente
Receber transação como entrada
1. Obter conteúdo de https://<app>/api/transactions/apple-pay
     Método: POST
     Cabeçalhos: Authorization = Bearer dvf_…
     Pedir Corpo (JSON): amount = Valor · merchant = Comerciante · card = Cartão ou Tíquete
2. Obter Valor para message em Conteúdos do URL
3. Mostrar Notificação: Valor do Dicionário
```

## 4. Testar

### Sem compra: toque no ▶

Na automação, toque no **▶** para rodar o atalho na hora. Como não houve compra, as variáveis vão vazias e a notificação mostra uma mensagem `⚠️` do app (ex.: `⚠️ Estabelecimento não informado.`). Nada é registrado, e essa mensagem prova que a URL e o token estão certos.

- `🔒 Token inválido…`: a URL está certa, mas o token não. Veja "Problemas comuns".
- Uma página HTML ou um erro estranho: a URL ou o método estão errados.

### Com uma compra

1. Faça uma compra com Apple Pay.
2. A notificação deve mostrar algo como `✅ R$ 25,90 · Padaria São José · Alimentação` (ou `… · A categorizar`, se o app ainda não souber a categoria).
3. Em **Ajustes → Atalho do iPhone**, a compra aparece em **Último registro recebido**, com o dia e a hora em que chegou. Ela também aparece no extrato.

Para testar o endpoint sem fazer uma compra, use o `curl` do [README](../README.md#registro-via-apple-pay).

## Limitação: sem internet, a compra não é registrada

Se o iPhone estiver **sem internet** na hora da compra (modo avião, sem sinal, sem dados), a chamada do Atalho falha e a compra **não é registrada**. O iOS não tenta de novo depois. Nesse caso, lance o gasto à mão pelo **+**.

## Problemas comuns

### A notificação mostra uma mensagem do app

| Mensagem                                       | O que fazer                                                                                                                                          |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `🔒 Token inválido. Gere um novo em Ajustes.`  | O token foi revogado, colado pela metade ou sem o `Bearer `. Gere outro em **Ajustes → Tokens de API**, cole de novo no cabeçalho e revogue o antigo. |
| `⚠️ Dados inválidos. Confira o corpo…`         | O corpo não chegou como JSON. Em **Pedir Corpo**, escolha **JSON**.                                                                          |
| `⚠️ Valor não informado.` ou `⚠️ Não consegui ler o valor "…"` | O campo `amount` falta, está com outro nome ou não usa a variável **Valor**. Em **Pedir Corpo**, confira se a bolinha **Valor** está à direita, no lugar do **Texto**, e não grudada na chave `amount` (veja o passo 2.5). |
| `⚠️ Valor acima do limite de R$ 100.000,00: …` | Provável erro de leitura do valor. Lance à mão.                                                                                                       |
| `⚠️ Estabelecimento não informado.` ou `⚠️ Não consegui ler o estabelecimento "…"` | O campo `merchant` falta, está vazio ou não usa a variável **Comerciante**.                                       |
| `⚠️ 85% da meta de …` ou `🚨 112% da meta de … (estourou)` (segunda linha) | Não é erro: a compra foi registrada, e a categoria dela já passou de 80% da meta do mês. Confira em **Metas**. |
| `ℹ️ Já registrado: …`                          | O Atalho disparou duas vezes, ou houve outra compra igual no mesmo lugar em menos de 3 minutos. Na segunda hipótese, lance a segunda compra à mão.     |
| `🌎 Compra em moeda estrangeira não registrada` | Compras em outra moeda não são registradas. Lance à mão, em R$.                                                                                      |
| `↩️ Estorno/valor negativo não registrado`      | Estornos não são registrados.                                                                                                                        |
| `⚠️ Data inválida` / `⚠️ Data no futuro`        | Só acontece se o Atalho envia `occurredAt`. Remova o campo do corpo JSON (veja "E a data da compra?").                                               |
| `❌ Não consegui registrar agora.`             | Erro no servidor (ex.: banco fora do ar). Lance à mão e confira os logs da Vercel.                                                                    |

### Outros sintomas

- **Nenhuma notificação:** confira se a automação está ativada, se **Executar Imediatamente** está marcado e se as notificações do app **Atalhos** estão permitidas em **Ajustes do iPhone → Notificações**. Sem internet, também não chega nada (veja a limitação acima).
- **O iPhone pede confirmação a cada compra:** marque **Executar Imediatamente**.
- **Duas notificações:** desligue **Notificar Quando Executado**.
- **A notificação mostra um texto em JSON** (`{"id": …, "message": …}`): falta a ação **Obter Valor do Dicionário** com a chave `message`, ou a **Mostrar Notificação** está usando **Conteúdos do URL** em vez de **Valor do Dicionário**.
- **A notificação mostra uma página HTML ou um erro estranho:** a URL está errada (ex.: sem `/api/transactions/apple-pay` no fim) ou o método não é `POST`.
- **A compra entrou com a categoria errada:** corrija a categoria no extrato. As próximas compras no mesmo estabelecimento seguem a correção.
- **Registrou no lugar errado:** a URL do Atalho é de teste (`localhost` ou preview). Copie a URL em **Ajustes → Atalho do iPhone** no app de produção.

## Reconfigurar (iPhone novo ou token trocado)

1. Gere um token novo em **Ajustes → Tokens de API**.
2. No app **Atalhos**, abra a automação, toque na ação "Obter conteúdo de [URL]" e troque o token no cabeçalho `Authorization`.
3. Revogue o token antigo.
4. Faça uma compra de teste e confira em **Último registro recebido**.
