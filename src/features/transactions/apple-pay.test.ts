import { describe, expect, it, vi } from "vitest";

import type { SuggestedCategory } from "@/features/categorization/suggest";

import {
  APPLE_PAY_MAX_CENTS,
  type ApplePayDeps,
  type ApplePayEntry,
  handleApplePay,
  MESSAGES,
  merchantDescription,
  type RecordApplePay,
} from "./apple-pay";

/** O `Intl` separa o `R$` do número com espaço não separável. */
const NBSP = " ";
const NOW = new Date("2026-12-14T15:00:00Z");
const TOKEN = "dvf_tokenDeTesteQueNuncaPodeAparecer";
const FOOD: SuggestedCategory = { id: "cat-food", name: "Alimentação" };
const DUPLICATE_WINDOW_MS = 3 * 60 * 1000;

function request(body: unknown, authorization = `Bearer ${TOKEN}`) {
  return new Request("https://app.test/api/transactions/apple-pay", {
    method: "POST",
    headers: { authorization, "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/**
 * Banco falso: guarda os lançamentos com o `createdAt` do relógio do teste e
 * aplica a regra de duplicidade como a consulta real (mesmo usuário,
 * estabelecimento normalizado e valor, nos últimos 3 minutos).
 */
function setup(
  options: { category?: SuggestedCategory | null; userId?: string | null } = {},
) {
  let clock = NOW;
  const rows: (ApplePayEntry & {
    id: string;
    createdAt: Date;
    category: SuggestedCategory | null;
  })[] = [];

  const record = vi.fn<RecordApplePay>(async (entry, suggest) => {
    const existing = rows.findLast(
      (row) =>
        row.userId === entry.userId &&
        row.merchantNormalized === entry.merchantNormalized &&
        row.amountCents === entry.amountCents &&
        clock.getTime() - row.createdAt.getTime() <= DUPLICATE_WINDOW_MS,
    );
    if (existing) return { duplicate: true, transaction: existing };

    const category = await suggest();
    const row = {
      ...entry,
      id: `tx-${rows.length + 1}`,
      createdAt: clock,
      category,
    };
    rows.push(row);
    return { duplicate: false, transaction: row };
  });

  const suggestCategory = vi.fn<ApplePayDeps["suggestCategory"]>(async () =>
    options.category === undefined ? FOOD : options.category,
  );
  const onRecorded = vi.fn();
  const userId = options.userId === undefined ? "user-1" : options.userId;

  const deps: ApplePayDeps = {
    authenticate: async (req) =>
      req.headers.get("authorization") === `Bearer ${TOKEN}` ? userId : null,
    suggestCategory,
    record,
    onRecorded,
    now: () => clock,
  };

  return {
    deps,
    rows,
    record,
    suggestCategory,
    onRecorded,
    advance(ms: number) {
      clock = new Date(clock.getTime() + ms);
    },
  };
}

const PURCHASE = {
  amount: "R$ 25,90",
  merchant: "PADARIA SÃO JOSÉ LTDA",
  card: "Nubank",
};

describe("handleApplePay: sucesso", () => {
  it("registra a compra como saída variável e devolve 201 com a message", async () => {
    const ctx = setup();

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(201);
    expect(result.body).toEqual({
      id: "tx-1",
      amountCents: 2590,
      merchant: "PADARIA SÃO JOSÉ LTDA",
      category: FOOD,
      duplicate: false,
      message: `✅ R$${NBSP}25,90 · PADARIA SÃO JOSÉ LTDA · Alimentação`,
    });
    expect(ctx.rows[0]).toMatchObject({
      userId: "user-1",
      amountCents: 2590,
      description: "PADARIA SÃO JOSÉ LTDA",
      merchantRaw: "PADARIA SÃO JOSÉ LTDA",
      merchantNormalized: "padaria sao jose",
      cardName: "Nubank",
      occurredAt: NOW,
    });
    expect(ctx.onRecorded).toHaveBeenCalledOnce();
  });

  it("passa o estabelecimento normalizado, com a dica do prefixo, para a sugestão", async () => {
    const ctx = setup();

    await handleApplePay(
      request({ amount: 42, merchant: "IFD*Restaurante Bom Prato" }),
      ctx.deps,
    );

    expect(ctx.suggestCategory).toHaveBeenCalledWith("user-1", {
      name: "restaurante bom prato",
      categoryHint: "food",
    });
  });

  it("sem categoria sugerida, a message diz 'A categorizar'", async () => {
    const ctx = setup({ category: null });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(201);
    expect(result.body).toMatchObject({
      category: null,
      message: `✅ R$${NBSP}25,90 · PADARIA SÃO JOSÉ LTDA · A categorizar`,
    });
  });

  it("aceita valor numérico e cartão ausente", async () => {
    const ctx = setup();

    const result = await handleApplePay(
      request({ amount: 25.9, merchant: "Padaria São José" }),
      ctx.deps,
    );

    expect(result.status).toBe(201);
    expect(ctx.rows[0]).toMatchObject({ amountCents: 2590, cardName: null });
  });

  it("cartão vazio vira null", async () => {
    const ctx = setup();

    await handleApplePay(request({ ...PURCHASE, card: "  " }), ctx.deps);

    expect(ctx.rows[0].cardName).toBeNull();
  });

  it("usa o occurredAt informado", async () => {
    const ctx = setup();

    await handleApplePay(
      request({ ...PURCHASE, occurredAt: "2026-12-10T14:30:00-03:00" }),
      ctx.deps,
    );

    expect(ctx.rows[0].occurredAt).toEqual(new Date("2026-12-10T17:30:00Z"));
  });

  it("aceita occurredAt até 5 minutos à frente (relógio fora de sincronia)", async () => {
    const ctx = setup();
    const soon = new Date(NOW.getTime() + 5 * 60 * 1000).toISOString();

    const result = await handleApplePay(
      request({ ...PURCHASE, occurredAt: soon }),
      ctx.deps,
    );

    expect(result.status).toBe(201);
  });

  it("occurredAt vazio ou null vale agora", async () => {
    for (const occurredAt of ["", null]) {
      const ctx = setup();
      await handleApplePay(request({ ...PURCHASE, occurredAt }), ctx.deps);
      expect(ctx.rows[0].occurredAt).toEqual(NOW);
    }
  });

  it("aceita exatamente R$ 100.000,00", async () => {
    const ctx = setup();

    const result = await handleApplePay(
      request({ ...PURCHASE, amount: "R$ 100.000,00" }),
      ctx.deps,
    );

    expect(result.status).toBe(201);
    expect(ctx.rows[0].amountCents).toBe(APPLE_PAY_MAX_CENTS);
  });
});

describe("handleApplePay: duplicidade", () => {
  it("a mesma compra em menos de 3 minutos devolve 200 com duplicate: true", async () => {
    const ctx = setup();
    const first = await handleApplePay(request(PURCHASE), ctx.deps);
    ctx.advance(2 * 60 * 1000);

    const second = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(second.status).toBe(200);
    expect(second.body).toEqual({
      id: "tx-1",
      amountCents: 2590,
      merchant: "PADARIA SÃO JOSÉ LTDA",
      category: FOOD,
      duplicate: true,
      message: `ℹ️ Já registrado: R$${NBSP}25,90 · PADARIA SÃO JOSÉ LTDA`,
    });
    expect("id" in first.body && first.body.id).toBe("tx-1");
    expect(ctx.rows).toHaveLength(1);
    expect(ctx.onRecorded).toHaveBeenCalledOnce();
  });

  it("não sugere categoria para um duplicado", async () => {
    const ctx = setup();
    await handleApplePay(request(PURCHASE), ctx.deps);

    await handleApplePay(request(PURCHASE), ctx.deps);

    expect(ctx.suggestCategory).toHaveBeenCalledOnce();
  });

  it("depois de 3 minutos, a mesma compra é registrada de novo", async () => {
    const ctx = setup();
    await handleApplePay(request(PURCHASE), ctx.deps);
    ctx.advance(3 * 60 * 1000 + 1);

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(201);
    expect(ctx.rows).toHaveLength(2);
  });

  it("valor diferente no mesmo estabelecimento não é duplicado", async () => {
    const ctx = setup();
    await handleApplePay(request(PURCHASE), ctx.deps);

    const result = await handleApplePay(
      request({ ...PURCHASE, amount: "R$ 25,91" }),
      ctx.deps,
    );

    expect(result.status).toBe(201);
  });
});

describe("handleApplePay: token", () => {
  it.each([
    ["inválido", "Bearer dvf_outroToken"],
    ["ausente", ""],
  ])("token %s devolve 401 sem ler o corpo nem gravar", async (_, auth) => {
    const ctx = setup();

    const result = await handleApplePay(request(PURCHASE, auth), ctx.deps);

    expect(result).toEqual({
      status: 401,
      body: { message: "🔒 Token inválido. Gere um novo em Ajustes." },
    });
    expect(ctx.record).not.toHaveBeenCalled();
  });

  it("token revogado (authenticate devolve null) devolve 401", async () => {
    const ctx = setup({ userId: null });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(401);
  });

  it("nunca devolve o token na resposta", async () => {
    const ctx = setup();

    const results = await Promise.all([
      handleApplePay(request(PURCHASE), ctx.deps),
      handleApplePay(request({ amount: "abc", merchant: "x" }), ctx.deps),
      handleApplePay(request("{"), ctx.deps),
    ]);

    expect(JSON.stringify(results)).not.toContain(TOKEN);
  });
});

describe("handleApplePay: valor", () => {
  it.each([
    ["abc", `⚠️ Não consegui ler o valor "abc"`],
    ["0", `⚠️ Não consegui ler o valor "0"`],
    ["", `⚠️ Não consegui ler o valor ""`],
    [25.999, `⚠️ Não consegui ler o valor "25.999"`],
    ["-R$ 25,90", "↩️ Estorno/valor negativo não registrado: -R$ 25,90"],
    [-25.9, "↩️ Estorno/valor negativo não registrado: -25.9"],
    [
      "US$ 12.00",
      "🌎 Compra em moeda estrangeira não registrada: US$ 12.00. Lance manualmente em R$.",
    ],
    [
      "€ 8,50",
      "🌎 Compra em moeda estrangeira não registrada: € 8,50. Lance manualmente em R$.",
    ],
    [
      "R$ 100.000,01",
      `⚠️ Valor acima do limite de R$${NBSP}100.000,00: R$ 100.000,01`,
    ],
  ])("%j devolve 400 sem gravar", async (amount, message) => {
    const ctx = setup();

    const result = await handleApplePay(
      request({ ...PURCHASE, amount }),
      ctx.deps,
    );

    expect(result).toEqual({ status: 400, body: { message } });
    expect(ctx.record).not.toHaveBeenCalled();
  });

  it("valor ausente ou de outro tipo devolve 400", async () => {
    const ctx = setup();

    for (const amount of [undefined, null, true, { v: 1 }]) {
      const result = await handleApplePay(
        request({ merchant: "Padaria", amount }),
        ctx.deps,
      );
      expect(result).toEqual({
        status: 400,
        body: { message: MESSAGES.missingAmount },
      });
    }
  });
});

describe("handleApplePay: estabelecimento", () => {
  it.each(["", "   ", "***", "PAG*", "- . -"])(
    "%j devolve 400 sem gravar",
    async (merchant) => {
      const ctx = setup();

      const result = await handleApplePay(
        request({ ...PURCHASE, merchant }),
        ctx.deps,
      );

      expect(result).toEqual({
        status: 400,
        body: {
          message: `⚠️ Não consegui ler o estabelecimento "${merchant.trim()}"`,
        },
      });
      expect(ctx.record).not.toHaveBeenCalled();
    },
  );

  it("estabelecimento ausente devolve 400", async () => {
    const ctx = setup();

    const result = await handleApplePay(request({ amount: "10" }), ctx.deps);

    expect(result.body).toEqual({ message: MESSAGES.missingMerchant });
  });

  it("nome longo demais devolve 400", async () => {
    const ctx = setup();

    const result = await handleApplePay(
      request({ ...PURCHASE, merchant: "a".repeat(201) }),
      ctx.deps,
    );

    expect(result.body).toEqual({ message: MESSAGES.merchantTooLong });
  });
});

describe("handleApplePay: data", () => {
  it.each(["ontem", "2026-12-10 14:30", "10/12/2026", "2026-13-40T00:00:00Z"])(
    "occurredAt %j devolve 400 'Data inválida'",
    async (occurredAt) => {
      const ctx = setup();

      const result = await handleApplePay(
        request({ ...PURCHASE, occurredAt }),
        ctx.deps,
      );

      expect(result).toEqual({
        status: 400,
        body: { message: "⚠️ Data inválida" },
      });
    },
  );

  it("occurredAt mais de 5 minutos à frente devolve 400 'Data no futuro'", async () => {
    const ctx = setup();
    const later = new Date(NOW.getTime() + 5 * 60 * 1000 + 1000).toISOString();

    const result = await handleApplePay(
      request({ ...PURCHASE, occurredAt: later }),
      ctx.deps,
    );

    expect(result).toEqual({
      status: 400,
      body: { message: "⚠️ Data no futuro" },
    });
    expect(ctx.record).not.toHaveBeenCalled();
  });
});

describe("handleApplePay: corpo", () => {
  it.each(["{", "", "[]", "null", '"texto"'])(
    "corpo %j devolve 400 com message",
    async (body) => {
      const ctx = setup();

      const result = await handleApplePay(request(body), ctx.deps);

      expect(result.status).toBe(400);
      expect(result.body.message).toMatch(/^⚠️ /);
      expect(ctx.record).not.toHaveBeenCalled();
    },
  );

  it("erro do banco sobe para a rota responder 500", async () => {
    const ctx = setup();
    ctx.record.mockRejectedValueOnce(new Error("conexão caiu"));

    await expect(handleApplePay(request(PURCHASE), ctx.deps)).rejects.toThrow(
      "conexão caiu",
    );
    expect(ctx.onRecorded).not.toHaveBeenCalled();
  });
});

describe("merchantDescription", () => {
  it("tira espaços sobrando e corta em 100 caracteres sem espaço no fim", () => {
    expect(merchantDescription("  Padaria   São José  ")).toBe(
      "Padaria São José",
    );
    const long = `${"a".repeat(99)} bcd`;
    expect(merchantDescription(long)).toBe("a".repeat(99));
  });
});
