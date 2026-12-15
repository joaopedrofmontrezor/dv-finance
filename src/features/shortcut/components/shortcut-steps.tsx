import { ChevronRight } from "lucide-react";
import Link from "next/link";

/**
 * Passo a passo para configurar o Atalho no próprio iPhone (SPEC §5.1). Mesmo
 * conteúdo essencial de `docs/ATALHO-IOS.md`: ao mudar um, atualize o outro.
 */
export function ShortcutSteps() {
  return (
    <section aria-labelledby="steps-heading" className="flex flex-col gap-3">
      <h3 id="steps-heading" className="text-sm font-medium">
        Como configurar
      </h3>
      <p className="text-sm text-muted-foreground">
        Os nomes podem variar um pouco conforme a versão do iOS.
      </p>

      <div className="flex flex-col gap-2">
        <StepGroup title="1. Antes de começar" defaultOpen>
          <li>
            Deixe esta tela aberta: você vai voltar aqui para copiar a{" "}
            <Ui>URL do endpoint</Ui> (acima) e o token.
          </li>
          <li>
            O token é gerado em{" "}
            <Link
              href="/ajustes/tokens"
              className="font-medium underline underline-offset-4"
            >
              Ajustes → Tokens de API
            </Link>{" "}
            e aparece <Ui>uma única vez</Ui>. Gere quando chegar no passo do
            cabeçalho (3.4) e não feche a tela do token antes de colar.
          </li>
        </StepGroup>

        <StepGroup title="2. Criar a automação">
          <li>
            Abra o app <Ui>Atalhos</Ui>, vá na aba <Ui>Automação</Ui> e toque em{" "}
            <Ui>+</Ui> (ou <Ui>Nova Automação</Ui>).
          </li>
          <li>
            Escolha <Ui>Transação</Ui>.
          </li>
          <li>
            Em <Ui>Cartão</Ui>, marque os cartões da Carteira que devem ser
            registrados. Deixe as demais opções como estão, para valer em
            qualquer compra.
          </li>
          <li>
            Marque <Ui>Executar Imediatamente</Ui> e desligue{" "}
            <Ui>Notificar Quando Executado</Ui> (senão chegam duas
            notificações).
          </li>
          <li>
            Toque em <Ui>Seguinte</Ui> e escolha{" "}
            <Ui>Nova Automação em Branco</Ui>.
          </li>
        </StepGroup>

        <StepGroup title="3. Enviar a compra para o app">
          <li>
            Adicione a ação <Ui>Obter Conteúdo do URL</Ui>.
          </li>
          <li>
            No lugar de <Ui>URL</Ui>, cole a <Ui>URL do endpoint</Ui> copiada
            acima.
          </li>
          <li>
            Toque na seta da ação para ver mais opções e mude <Ui>Método</Ui>{" "}
            para <Code>POST</Code>.
          </li>
          <li>
            Em <Ui>Cabeçalhos</Ui>, toque em <Ui>Adicionar novo cabeçalho</Ui>:
            <FieldList>
              <li>
                <Ui>Chave</Ui>: <Code>Authorization</Code>
              </li>
              <li>
                <Ui>Texto</Ui>: <Code>Bearer</Code>, um espaço e o token (
                <Code>Bearer dvf_…</Code>)
              </li>
            </FieldList>
          </li>
          <li>
            Em <Ui>Corpo da Solicitação</Ui>, escolha <Ui>JSON</Ui> e adicione
            três campos do tipo <Ui>Texto</Ui>:
            <FieldList>
              <li>
                <Code>amount</Code> → variável <Ui>Valor</Ui>
              </li>
              <li>
                <Code>merchant</Code> → variável <Ui>Comerciante</Ui>
              </li>
              <li>
                <Code>card</Code> → variável <Ui>Cartão</Ui> (opcional)
              </li>
            </FieldList>
            Para inserir a variável, toque no campo do valor, escolha{" "}
            <Ui>Entrada do Atalho</Ui> na barra acima do teclado, toque nela de
            novo e escolha o item (<Ui>Valor</Ui>, <Ui>Comerciante</Ui> ou{" "}
            <Ui>Cartão</Ui>). Não envie a data: o app usa a hora do registro.
          </li>
        </StepGroup>

        <StepGroup title="4. Mostrar a confirmação">
          <li>
            Adicione <Ui>Obter Valor do Dicionário</Ui>: obter <Ui>Valor</Ui>{" "}
            para a chave <Code>message</Code> em <Ui>Conteúdo do URL</Ui>.
          </li>
          <li>
            Adicione <Ui>Mostrar Notificação</Ui> com a variável{" "}
            <Ui>Valor do Dicionário</Ui>.
          </li>
          <li>
            Toque em <Ui>OK</Ui> para salvar a automação.
          </li>
        </StepGroup>

        <StepGroup title="5. Testar">
          <li>
            Faça uma compra com Apple Pay. A notificação deve mostrar algo como{" "}
            <Code>✅ R$ 25,90 · Padaria São José · Alimentação</Code>.
          </li>
          <li>
            Volte a esta tela: a compra aparece em{" "}
            <Ui>Último registro recebido</Ui> e no extrato.
          </li>
          <li>
            Sem internet na hora da compra, ela <Ui>não é registrada</Ui>. Nesse
            caso, lance à mão pelo <Ui>+</Ui>.
          </li>
        </StepGroup>

        <StepGroup title="Se algo der errado" ordered={false}>
          <li>
            <Code>🔒 Token inválido</Code>: o token foi revogado ou colado
            errado. Gere outro e confira o <Code>Bearer </Code> com espaço.
          </li>
          <li>
            <Code>⚠️ Dados inválidos</Code>: em <Ui>Corpo da Solicitação</Ui>,
            escolha <Ui>JSON</Ui>.
          </li>
          <li>
            <Code>⚠️</Code> sobre valor ou estabelecimento: confira se{" "}
            <Code>amount</Code> usa a variável <Ui>Valor</Ui> e{" "}
            <Code>merchant</Code>, a variável <Ui>Comerciante</Ui>.
          </li>
          <li>
            <Code>ℹ️ Já registrado</Code>: o Atalho disparou duas vezes, ou
            houve outra compra igual no mesmo lugar em menos de 3 minutos. Nesse
            caso, lance a segunda à mão.
          </li>
          <li>
            <Code>🌎</Code> ou <Code>↩️</Code>: compras em moeda estrangeira e
            estornos não são registrados. Lance à mão, se quiser.
          </li>
          <li>
            A notificação mostra um texto em JSON: falta o{" "}
            <Ui>Obter Valor do Dicionário</Ui> com a chave <Code>message</Code>.
          </li>
          <li>
            Nenhuma notificação: confira se a automação está ativada, se{" "}
            <Ui>Executar Imediatamente</Ui> está marcado e se as notificações do
            app Atalhos estão permitidas em <Ui>Ajustes do iPhone</Ui>.
          </li>
        </StepGroup>
      </div>
    </section>
  );
}

/** Seção recolhível, com os passos numerados (ou em tópicos). */
function StepGroup({
  title,
  defaultOpen = false,
  ordered = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  ordered?: boolean;
  children: React.ReactNode;
}) {
  const List = ordered ? "ol" : "ul";

  return (
    <details open={defaultOpen} className="group rounded-xl border">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-3 font-medium outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
          aria-hidden
        />
        {title}
      </summary>
      <List
        className={
          ordered
            ? "flex list-decimal flex-col gap-3 pr-3 pb-4 pl-10 text-sm marker:text-muted-foreground"
            : "flex list-disc flex-col gap-3 pr-3 pb-4 pl-10 text-sm marker:text-muted-foreground"
        }
      >
        {children}
      </List>
    </details>
  );
}

/** Lista dos campos de uma ação (cabeçalho, corpo JSON). */
function FieldList({ children }: { children: React.ReactNode }) {
  return (
    <ul className="my-2 flex list-disc flex-col gap-1.5 pl-5">{children}</ul>
  );
}

/** Nome de algo na tela do iPhone (app, aba, ação, campo, opção). */
function Ui({ children }: { children: React.ReactNode }) {
  return <strong className="font-semibold">{children}</strong>;
}

/** Texto para digitar exatamente como está. */
function Code({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-[0.8125rem] wrap-break-word">
      {children}
    </code>
  );
}
