import { describe, expect, it, vi } from "vitest";

import type { SuggestedCategory } from "@/features/categorization/suggest";
import {
  APPLE_PAY_DAILY_LIMIT,
  APPLE_PAY_RATE_LIMIT,
  APPLE_PAY_RATE_WINDOW_MS,
} from "@/features/api-tokens/rate-limit";
import { toDateKey } from "@/lib/dates";

import {
  APPLE_PAY_MAX_CENTS,
  type ApplePayDeps,
  type ApplePayEntry,
  budgetAlertLine,
  handleApplePay,
  MESSAGES,
  merchantDescription,
  rateLimitBlock,
  type RecordApplePay,
} from "./apple-pay";

/** O `Intl` separa o `R$` do número com espaço não separável. */
const NBSP = " ";
const NOW = new Date("2026-12-14T15:00:00Z");
const TOKEN = "dvf_tokenDeTesteQueNuncaPodeAparecer";
/** Outro token do mesmo usuário (ex.: outro iPhone). */
const OTHER_TOKEN = "dvf_outroTokenDoMesmoUsuario";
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
 * estabelecimento normalizado e valor, nos últimos 3 minutos). As metas
 * (`budgets`: id da categoria → limite) somam o gasto do mês em São Paulo.
 * O rate limit conta por token numa janela fixa e no dia de São Paulo, como o
 * upsert real.
 */
function setup(
  options: {
    category?: SuggestedCategory | null;
    userId?: string | null;
    budgets?: Record<string, number>;
    budgetError?: Error;
  } = {},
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

  const getBudget = vi.fn<ApplePayDeps["getBudget"]>(
    async (owner, categoryId, dateKey) => {
      if (options.budgetError) throw options.budgetError;
      const limitCents = options.budgets?.[categoryId];
      if (limitCents === undefined) return null;
      const month = dateKey.slice(0, 7);
      const spentCents = rows
        .filter(
          (row) =>
            row.userId === owner &&
            row.category?.id === categoryId &&
            toDateKey(row.occurredAt).startsWith(month),
        )
        .reduce((sum, row) => sum + row.amountCents, 0);
      return { limitCents, spentCents };
    },
  );
  const onBudgetError = vi.fn();

  const tokenIds: Record<string, string> = {
    [`Bearer ${TOKEN}`]: "token-1",
    [`Bearer ${OTHER_TOKEN}`]: "token-2",
  };
  const windows = new Map<
    string,
    { start: Date; count: number; dayKey: string; dayCount: number }
  >();
  const consumeRateLimit = vi.fn<ApplePayDeps["consumeRateLimit"]>(
    async (tokenId, now) => {
      const today = toDateKey(now);
      const window = windows.get(tokenId) ?? {
        start: now,
        count: 0,
        dayKey: today,
        dayCount: 0,
      };
      if (now.getTime() - window.start.getTime() >= APPLE_PAY_RATE_WINDOW_MS) {
        window.start = now;
        window.count = 0;
      }
      if (window.dayKey !== today) {
        window.dayKey = today;
        window.dayCount = 0;
      }
      window.count += 1;
      window.dayCount += 1;
      windows.set(tokenId, window);
      return { minute: window.count, day: window.dayCount };
    },
  );
  const onRateLimited = vi.fn<ApplePayDeps["onRateLimited"]>();

  const deps: ApplePayDeps = {
    authenticate: async (req) => {
      const tokenId = tokenIds[req.headers.get("authorization") ?? ""];
      return tokenId && userId ? { userId, tokenId } : null;
    },
    consumeRateLimit,
    onRateLimited,
    suggestCategory,
    record,
    onRecorded,
    getBudget,
    onBudgetError,
    now: () => clock,
  };

  return {
    deps,
    rows,
    record,
    suggestCategory,
    onRecorded,
    getBudget,
    onBudgetError,
    consumeRateLimit,
    onRateLimited,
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
      budget: null,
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
      budget: null,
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

describe("handleApplePay: meta", () => {
  const HEADLINE = `✅ R$${NBSP}25,90 · PADARIA SÃO JOSÉ LTDA · Alimentação`;

  it("abaixo de 80% devolve a meta sem alerta na message", async () => {
    const ctx = setup({ budgets: { [FOOD.id]: 10000 } });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(201);
    expect(result.body).toMatchObject({
      budget: { limitCents: 10000, spentCents: 2590, percent: 25 },
      message: HEADLINE,
    });
    expect(ctx.getBudget).toHaveBeenCalledWith("user-1", FOOD.id, "2026-12-14");
  });

  it("a partir de 80%, a message ganha a linha de atenção", async () => {
    const ctx = setup({ budgets: { [FOOD.id]: 3000 } });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.body).toMatchObject({
      budget: { limitCents: 3000, spentCents: 2590, percent: 86 },
      message: `${HEADLINE}\n⚠️ 86% da meta de Alimentação`,
    });
  });

  it("estourada, a message ganha a linha de estouro", async () => {
    const ctx = setup({ budgets: { [FOOD.id]: 2000 } });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.body).toMatchObject({
      budget: { limitCents: 2000, spentCents: 2590, percent: 129 },
      message: `${HEADLINE}\n🚨 129% da meta de Alimentação (estourou)`,
    });
  });

  it("soma as compras anteriores do mês", async () => {
    const ctx = setup({ budgets: { [FOOD.id]: 10000 } });
    await handleApplePay(request({ ...PURCHASE, amount: "50" }), ctx.deps);

    const result = await handleApplePay(
      request({ ...PURCHASE, amount: "30" }),
      ctx.deps,
    );

    expect(result.body).toMatchObject({
      budget: { limitCents: 10000, spentCents: 8000, percent: 80 },
      message: `✅ R$${NBSP}30,00 · PADARIA SÃO JOSÉ LTDA · Alimentação\n⚠️ 80% da meta de Alimentação`,
    });
  });

  it("usa o mês do occurredAt em São Paulo", async () => {
    const ctx = setup({ budgets: { [FOOD.id]: 3000 } });
    await handleApplePay(request({ ...PURCHASE, amount: "20" }), ctx.deps);

    // 01/12 02:30 em UTC, mas ainda 30/11 em São Paulo.
    const result = await handleApplePay(
      request({ ...PURCHASE, occurredAt: "2026-11-30T23:30:00-03:00" }),
      ctx.deps,
    );

    expect(ctx.getBudget).toHaveBeenLastCalledWith(
      "user-1",
      FOOD.id,
      "2026-11-30",
    );
    expect(result.body).toMatchObject({
      budget: { limitCents: 3000, spentCents: 2590, percent: 86 },
    });
  });

  it("o duplicado também traz a meta e o alerta", async () => {
    const ctx = setup({ budgets: { [FOOD.id]: 3000 } });
    await handleApplePay(request(PURCHASE), ctx.deps);

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      duplicate: true,
      budget: { limitCents: 3000, spentCents: 2590, percent: 86 },
      message: `ℹ️ Já registrado: R$${NBSP}25,90 · PADARIA SÃO JOSÉ LTDA\n⚠️ 86% da meta de Alimentação`,
    });
  });

  it("sem categoria, não busca a meta", async () => {
    const ctx = setup({ category: null, budgets: { [FOOD.id]: 1000 } });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.body).toMatchObject({ budget: null });
    expect(ctx.getBudget).not.toHaveBeenCalled();
  });

  it("categoria sem meta devolve budget null", async () => {
    const ctx = setup({ budgets: { "cat-outra": 1000 } });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.body).toMatchObject({ budget: null, message: HEADLINE });
  });

  it("se a busca da meta falhar, a compra continua registrada (201, sem alerta)", async () => {
    const error = new Error("banco fora do ar");
    const ctx = setup({ budgets: { [FOOD.id]: 1000 }, budgetError: error });

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(201);
    expect(result.body).toMatchObject({ budget: null, message: HEADLINE });
    expect(ctx.onBudgetError).toHaveBeenCalledWith(error);
    expect(ctx.rows).toHaveLength(1);
  });
});

describe("budgetAlertLine", () => {
  it.each([
    [7999, null],
    [8000, "⚠️ 80% da meta de Alimentação"],
    [9990, "⚠️ 99% da meta de Alimentação"],
    [9999, "⚠️ 99% da meta de Alimentação"],
    [10000, "🚨 100% da meta de Alimentação (estourou)"],
    [11250, "🚨 112% da meta de Alimentação (estourou)"],
  ])("gasto de %i num limite de 10000 → %j", (spentCents, expected) => {
    expect(
      budgetAlertLine("Alimentação", { limitCents: 10000, spentCents }),
    ).toBe(expected);
  });

  it("sem gasto, nada", () => {
    expect(
      budgetAlertLine("Alimentação", { limitCents: 10000, spentCents: 0 }),
    ).toBeNull();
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

describe("handleApplePay: rate limit", () => {
  /** `count` compras diferentes, uma depois da outra, pelo token dado. */
  async function purchases(
    ctx: ReturnType<typeof setup>,
    count: number,
    token = TOKEN,
  ) {
    const results = [];
    for (let i = 0; i < count; i++) {
      results.push(
        await handleApplePay(
          request(
            { amount: `R$ ${i + 1},00`, merchant: "Padaria" },
            `Bearer ${token}`,
          ),
          ctx.deps,
        ),
      );
    }
    return results;
  }

  it(`aceita ${APPLE_PAY_RATE_LIMIT} chamadas por minuto e recusa a seguinte com 429, sem ler o corpo nem gravar`, async () => {
    const ctx = setup();

    const accepted = await purchases(ctx, APPLE_PAY_RATE_LIMIT);
    expect(accepted.map((result) => result.status)).toEqual(
      Array(APPLE_PAY_RATE_LIMIT).fill(201),
    );

    ctx.record.mockClear();
    const blocked = await handleApplePay(request("{"), ctx.deps);

    expect(blocked).toEqual({
      status: 429,
      body: {
        message: "⏳ Muitas compras seguidas. Tente de novo em instantes.",
      },
    });
    expect(ctx.record).not.toHaveBeenCalled();
    expect(ctx.consumeRateLimit).toHaveBeenLastCalledWith("token-1", NOW);
  });

  it("libera de novo quando o minuto acaba", async () => {
    const ctx = setup();
    await purchases(ctx, APPLE_PAY_RATE_LIMIT + 1);

    ctx.advance(APPLE_PAY_RATE_WINDOW_MS);
    const [result] = await purchases(ctx, 1);

    expect(result?.status).toBe(200); // R$ 1,00 na Padaria ainda é duplicado
  });

  it("conta cada token separado", async () => {
    const ctx = setup();
    await purchases(ctx, APPLE_PAY_RATE_LIMIT + 1);

    const result = await handleApplePay(
      request(PURCHASE, `Bearer ${OTHER_TOKEN}`),
      ctx.deps,
    );

    expect(result.status).toBe(201);
  });

  it("conta também as chamadas recusadas e os duplicados", async () => {
    const ctx = setup();
    for (let i = 0; i < APPLE_PAY_RATE_LIMIT / 2; i++) {
      await handleApplePay(request(PURCHASE), ctx.deps);
      await handleApplePay(request({ amount: "abc", merchant: "x" }), ctx.deps);
    }

    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(429);
  });

  it("avisa o início do bloqueio uma vez por janela, sem o token", async () => {
    const ctx = setup();
    await purchases(ctx, APPLE_PAY_RATE_LIMIT + 3);

    expect(ctx.onRateLimited).toHaveBeenCalledTimes(1);
    expect(ctx.onRateLimited).toHaveBeenCalledWith({
      tokenId: "token-1",
      limit: "minute",
      at: NOW,
    });

    ctx.advance(APPLE_PAY_RATE_WINDOW_MS);
    await purchases(ctx, APPLE_PAY_RATE_LIMIT + 1);

    expect(ctx.onRateLimited).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(ctx.onRateLimited.mock.calls)).not.toContain(TOKEN);
  });

  it("não avisa nada abaixo do limite", async () => {
    const ctx = setup();
    await purchases(ctx, APPLE_PAY_RATE_LIMIT);

    expect(ctx.onRateLimited).not.toHaveBeenCalled();
  });

  it("token inválido não conta", async () => {
    const ctx = setup();

    await handleApplePay(request(PURCHASE, "Bearer dvf_outroToken"), ctx.deps);

    expect(ctx.consumeRateLimit).not.toHaveBeenCalled();
  });

  it("deixa o erro do banco subir (a rota responde 500)", async () => {
    const ctx = setup();
    ctx.consumeRateLimit.mockRejectedValueOnce(new Error("db fora"));

    await expect(handleApplePay(request(PURCHASE), ctx.deps)).rejects.toThrow(
      "db fora",
    );
    expect(ctx.record).not.toHaveBeenCalled();
  });
});

describe("handleApplePay: teto diário", () => {
  /**
   * `count` chamadas pelo token, no ritmo do limite por minuto (o relógio anda
   * 1 minuto a cada `APPLE_PAY_RATE_LIMIT`), cada uma com um valor diferente.
   */
  async function paced(ctx: ReturnType<typeof setup>, count: number) {
    const results = [];
    for (let i = 0; i < count; i++) {
      if (i > 0 && i % APPLE_PAY_RATE_LIMIT === 0) {
        ctx.advance(APPLE_PAY_RATE_WINDOW_MS);
      }
      results.push(
        await handleApplePay(
          request({ amount: `R$ ${i + 1},00`, merchant: "Padaria" }),
          ctx.deps,
        ),
      );
    }
    return results;
  }

  it(`aceita ${APPLE_PAY_DAILY_LIMIT} chamadas no dia e recusa a seguinte com 429, sem ler o corpo nem gravar`, async () => {
    const ctx = setup();

    const accepted = await paced(ctx, APPLE_PAY_DAILY_LIMIT);
    expect(accepted.every((result) => result.status === 201)).toBe(true);

    ctx.advance(APPLE_PAY_RATE_WINDOW_MS);
    ctx.record.mockClear();
    const blocked = await handleApplePay(request("{"), ctx.deps);

    expect(blocked).toEqual({
      status: 429,
      body: {
        message:
          "⏳ Limite de 100 compras por dia atingido. Lance manualmente.",
      },
    });
    expect(ctx.record).not.toHaveBeenCalled();
    expect(ctx.onRateLimited).toHaveBeenCalledTimes(1);
    expect(ctx.onRateLimited).toHaveBeenCalledWith(
      expect.objectContaining({ tokenId: "token-1", limit: "day" }),
    );
  });

  it("o teto diário vence o limite por minuto e avisa só uma vez no dia", async () => {
    const ctx = setup();
    await paced(ctx, APPLE_PAY_DAILY_LIMIT);

    // Ainda no minuto da 100ª chamada: o minuto também estourou.
    const results = [];
    for (let i = 0; i < 3; i++) {
      results.push(await handleApplePay(request(PURCHASE), ctx.deps));
    }

    expect(results.map((result) => result.body.message)).toEqual(
      Array(3).fill(MESSAGES.dailyLimited),
    );
    expect(ctx.onRateLimited).toHaveBeenCalledTimes(1);
    expect(ctx.onRateLimited).toHaveBeenLastCalledWith(
      expect.objectContaining({ limit: "day" }),
    );
  });

  it("libera de novo no dia seguinte, em São Paulo", async () => {
    const ctx = setup();
    await paced(ctx, APPLE_PAY_DAILY_LIMIT + 1);

    // 14/12 12:10 → 15/12 00:00 em São Paulo (03:00 UTC).
    ctx.advance(new Date("2026-12-15T03:00:00Z").getTime() - NOW.getTime());
    const result = await handleApplePay(request(PURCHASE), ctx.deps);

    expect(result.status).toBe(201);
  });

  it("conta cada token separado", async () => {
    const ctx = setup();
    await paced(ctx, APPLE_PAY_DAILY_LIMIT + 1);

    const result = await handleApplePay(
      request(PURCHASE, `Bearer ${OTHER_TOKEN}`),
      ctx.deps,
    );

    expect(result.status).toBe(201);
  });
});

describe("rateLimitBlock", () => {
  const MINUTE = APPLE_PAY_RATE_LIMIT;
  const DAY = APPLE_PAY_DAILY_LIMIT;

  it.each([
    [{ minute: 1, day: 1 }, null],
    [{ minute: MINUTE, day: DAY }, null],
    [
      { minute: MINUTE + 1, day: 20 },
      { limit: "minute", first: true },
    ],
    [
      { minute: MINUTE + 2, day: 20 },
      { limit: "minute", first: false },
    ],
    [
      { minute: 1, day: DAY + 1 },
      { limit: "day", first: true },
    ],
    [
      { minute: MINUTE + 1, day: DAY + 1 },
      { limit: "day", first: true },
    ],
    [
      { minute: MINUTE + 1, day: DAY + 5 },
      { limit: "day", first: false },
    ],
  ])("%o → %o", (counts, expected) => {
    expect(rateLimitBlock(counts)).toEqual(expected);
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
