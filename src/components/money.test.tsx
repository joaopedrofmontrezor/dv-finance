import { renderToReadableStream } from "react-dom/server";
import { describe, expect, expectTypeOf, it } from "vitest";

import { HideValuesProvider } from "@/components/hide-values-provider";
import { Money } from "@/components/money";
import {
  formatBRL,
  formatCompactAmount,
  HIDDEN_MONEY,
  HIDDEN_MONEY_COMPACT,
} from "@/lib/money";

/** Renderiza como no servidor (SSR), com a preferência vinda do cookie. */
async function renderSSR(node: React.ReactNode, hidden: boolean) {
  const stream = await renderToReadableStream(
    <HideValuesProvider initialHidden={Promise.resolve(hidden)}>
      {node}
    </HideValuesProvider>,
    { onError: () => {} },
  );
  await stream.allReady;
  return new Response(stream).text();
}

describe("<Money>", () => {
  it("mostra o valor formatado com os valores visíveis", async () => {
    const html = await renderSSR(<Money cents={2590} />, false);

    expect(html).toContain(formatBRL(2590));
    expect(html).not.toContain(HIDDEN_MONEY);
    expect(html).not.toContain("Valor oculto");
  });

  it("no modo oculto, o servidor já renderiza R$ •••• sem o valor", async () => {
    const html = await renderSSR(<Money cents={2590} />, true);

    expect(html).toContain(HIDDEN_MONEY);
    expect(html).not.toContain("25,90");
  });

  it("no modo oculto, o leitor de tela ouve “Valor oculto”, não os pontos", async () => {
    const html = await renderSSR(<Money cents={2590} />, true);

    expect(html).toContain(`<span aria-hidden="true">${HIDDEN_MONEY}</span>`);
    expect(html).toContain(`<span class="sr-only">Valor oculto</span>`);
  });

  it.each([true, false])(
    "mantém a cor de entrada/saída (oculto: %s)",
    async (hidden) => {
      const income = await renderSSR(
        <Money cents={100} type="income" />,
        hidden,
      );
      const expense = await renderSSR(
        <Money cents={100} type="expense" />,
        hidden,
      );

      expect(income).toContain("text-income");
      expect(expense).toContain("text-expense");
    },
  );

  it("compacto mostra o número curto, sem R$", async () => {
    const html = await renderSSR(<Money cents={123_456} compact />, false);

    expect(html).toContain(formatCompactAmount(123_456));
    expect(html).not.toContain("R$");
  });

  it("compacto oculto mostra só os pontos curtos", async () => {
    const html = await renderSSR(<Money cents={123_456} compact />, true);

    expect(html).toContain(
      `<span aria-hidden="true">${HIDDEN_MONEY_COMPACT}</span>`,
    );
    expect(html).not.toContain(HIDDEN_MONEY);
    expect(html).not.toContain("1,2");
  });

  it("fora do provider, falha com mensagem clara", async () => {
    await expect(
      renderToReadableStream(<Money cents={1} />, { onError: () => {} }),
    ).rejects.toThrow(/HideValuesProvider/);
  });

  it("não aceita prop para ocultar: quem decide é só o contexto no cliente", () => {
    // Se um Server Component pudesse passar `hidden`, um payload em cache do
    // router poderia trazer o estado antigo depois de tocar no olho.
    expectTypeOf<React.ComponentProps<typeof Money>>().not.toHaveProperty(
      "hidden",
    );
  });
});
