import { z } from "zod";

import type { AuthenticatedApiToken } from "@/features/api-tokens/authenticate";
import {
  APPLE_PAY_DAILY_LIMIT,
  APPLE_PAY_RATE_LIMIT,
  type ConsumeApiTokenRateLimit,
  type RateLimitCounts,
} from "@/features/api-tokens/rate-limit";
import {
  budgetPercent,
  budgetStatus,
  type BudgetStatus,
} from "@/features/budgets/progress";
import type { BudgetAmounts } from "@/features/budgets/queries";
import type { SuggestedCategory } from "@/features/categorization/suggest";
import { toDateKey } from "@/lib/dates";
import type { NormalizedMerchant } from "@/lib/merchant";
import { normalizeMerchant } from "@/lib/merchant";
import { formatBRL, parseAmountToCents } from "@/lib/money";

import { DESCRIPTION_MAX_LENGTH } from "./schemas";

/**
 * Registro de compras pelo Atalho do iPhone (SPEC §5.2). A rota em
 * `src/app/api/transactions/apple-pay/route.ts` só liga este handler ao banco;
 * a lógica fica aqui, com as dependências injetadas, para ser testada.
 */

/** Teto do Apple Pay: R$ 100.000,00 (§5.4). Lançamento manual não tem teto. */
export const APPLE_PAY_MAX_CENTS = 10_000_000;

/** Folga para relógios fora de sincronia antes de recusar uma data futura. */
export const FUTURE_TOLERANCE_MS = 5 * 60 * 1000;

/** Tamanho máximo do nome do estabelecimento e do cartão aceitos. */
export const MERCHANT_MAX_LENGTH = 200;
export const CARD_MAX_LENGTH = 100;

export const MESSAGES = {
  unauthorized: "🔒 Token inválido. Gere um novo em Ajustes.",
  rateLimited: "⏳ Muitas compras seguidas. Tente de novo em instantes.",
  dailyLimited: `⏳ Limite de ${APPLE_PAY_DAILY_LIMIT} compras por dia atingido. Lance manualmente.`,
  invalidBody: "⚠️ Dados inválidos. Confira o corpo enviado pelo Atalho.",
  missingAmount: "⚠️ Valor não informado.",
  missingMerchant: "⚠️ Estabelecimento não informado.",
  merchantTooLong: "⚠️ Nome do estabelecimento longo demais.",
  invalidCard: "⚠️ Cartão inválido.",
  invalidDate: "⚠️ Data inválida",
  futureDate: "⚠️ Data no futuro",
  internalError: "❌ Não consegui registrar agora. Lance manualmente.",
} as const;

const optionalText = (error: string, max: number) =>
  z
    .string({ error })
    .max(max, { error })
    .nullish()
    .transform((value) => value?.trim() || null);

const bodySchema = z.object(
  {
    amount: z.union([z.string(), z.number()], {
      error: MESSAGES.missingAmount,
    }),
    merchant: z
      .string({ error: MESSAGES.missingMerchant })
      .max(MERCHANT_MAX_LENGTH, { error: MESSAGES.merchantTooLong }),
    card: optionalText(MESSAGES.invalidCard, CARD_MAX_LENGTH),
    occurredAt: optionalText(MESSAGES.invalidDate, 100),
  },
  { error: MESSAGES.invalidBody },
);

const isoDateTime = z.iso.datetime({ offset: true });

/** Lançamento como o Apple Pay grava (`expense`, `variable`, `apple_pay`). */
export type ApplePayEntry = {
  userId: string;
  amountCents: number;
  /** Nome para exibir: o que veio, sem espaços sobrando, até 100 caracteres. */
  description: string;
  merchantRaw: string;
  merchantNormalized: string;
  cardName: string | null;
  occurredAt: Date;
};

export type RecordedTransaction = {
  id: string;
  amountCents: number;
  description: string;
  category: SuggestedCategory | null;
  /** Define o mês da meta usado no alerta. */
  occurredAt: Date;
};

export type RecordResult = {
  duplicate: boolean;
  transaction: RecordedTransaction;
};

/**
 * Checa duplicidade e insere, de forma atômica: se já houver uma compra do
 * Apple Pay igual registrada nos últimos 3 minutos, devolve essa com
 * `duplicate: true`; senão chama `suggest` e insere (§5.2).
 */
export type RecordApplePay = (
  entry: ApplePayEntry,
  suggest: () => Promise<SuggestedCategory | null>,
) => Promise<RecordResult>;

/** Qual limite recusou a chamada (#85). */
export type RateLimitKind = "minute" | "day";

/** Início de um bloqueio: a primeira chamada recusada da janela (#85). */
export type RateLimitBlock = {
  tokenId: string;
  limit: RateLimitKind;
  at: Date;
};

export type ApplePayDeps = {
  /** Dono e id do token de API, ou `null` (ausente, inválido ou revogado). */
  authenticate: (request: Request) => Promise<AuthenticatedApiToken | null>;
  /**
   * Conta mais uma chamada do token e devolve quantas já houve no minuto e no
   * dia, contando esta (rate limit, #74, #85).
   */
  consumeRateLimit: ConsumeApiTokenRateLimit;
  /**
   * Chamado só na primeira chamada recusada de cada janela (do minuto ou do
   * dia), para marcar o token e avisar o Healthchecks.io sem repetir a cada
   * chamada de um token vazado. Não pode atrasar a resposta.
   */
  onRateLimited: (block: RateLimitBlock) => void;
  suggestCategory: (
    userId: string,
    merchant: NormalizedMerchant,
  ) => Promise<SuggestedCategory | null>;
  record: RecordApplePay;
  /** Chamado só quando um lançamento novo foi inserido. */
  onRecorded: () => void;
  /**
   * Limite e gasto da meta da categoria no mês de `dateKey` (São Paulo), já
   * com o lançamento gravado; `null` sem meta ou com a categoria arquivada.
   */
  getBudget: (
    userId: string,
    categoryId: string,
    dateKey: string,
  ) => Promise<BudgetAmounts | null>;
  /** Falha ao buscar a meta: o lançamento já foi gravado e a resposta segue. */
  onBudgetError: (error: unknown) => void;
  now: () => Date;
};

/** Meta da categoria no corpo de sucesso (§5.2). */
export type ApplePayBudget = {
  limitCents: number;
  spentCents: number;
  /** % do limite gasto, arredondado para baixo, como na tela de Metas. */
  percent: number;
};

export type ApplePayResponseBody =
  | {
      id: string;
      amountCents: number;
      merchant: string;
      category: SuggestedCategory | null;
      budget: ApplePayBudget | null;
      duplicate: boolean;
      message: string;
    }
  | { message: string };

export type ApplePayResult = { status: number; body: ApplePayResponseBody };

const reject = (status: number, message: string): ApplePayResult => ({
  status,
  body: { message },
});

/**
 * Qual limite recusa a chamada, se algum, e se ela é a primeira recusada da
 * janela. O teto diário vem antes: passado dele, "tente de novo em instantes"
 * não seria verdade. As contagens são atômicas, então só uma chamada vê o
 * número logo acima do limite.
 */
export function rateLimitBlock(
  counts: RateLimitCounts,
): { limit: RateLimitKind; first: boolean } | null {
  if (counts.day > APPLE_PAY_DAILY_LIMIT) {
    return { limit: "day", first: counts.day === APPLE_PAY_DAILY_LIMIT + 1 };
  }
  if (counts.minute > APPLE_PAY_RATE_LIMIT) {
    return {
      limit: "minute",
      first: counts.minute === APPLE_PAY_RATE_LIMIT + 1,
    };
  }
  return null;
}

const RATE_LIMIT_MESSAGES: Record<RateLimitKind, string> = {
  minute: MESSAGES.rateLimited,
  day: MESSAGES.dailyLimited,
};

/** O valor como veio do Atalho, para as mensagens de rejeição. */
function receivedAmount(amount: string | number): string {
  return typeof amount === "number" ? String(amount) : amount.trim();
}

export function invalidAmountMessage(received: string): string {
  return `⚠️ Não consegui ler o valor "${received}"`;
}

export function negativeAmountMessage(received: string): string {
  return `↩️ Estorno/valor negativo não registrado: ${received}`;
}

export function foreignCurrencyMessage(received: string): string {
  return `🌎 Compra em moeda estrangeira não registrada: ${received}. Lance manualmente em R$.`;
}

export function amountOverLimitMessage(received: string): string {
  return `⚠️ Valor acima do limite de ${formatBRL(APPLE_PAY_MAX_CENTS)}: ${received}`;
}

export function invalidMerchantMessage(received: string): string {
  return `⚠️ Não consegui ler o estabelecimento "${received}"`;
}

/** `✅ R$ 25,90 · Padaria São José · Alimentação` */
export function recordedMessage(transaction: RecordedTransaction): string {
  const category = transaction.category?.name ?? "A categorizar";
  return `✅ ${formatBRL(transaction.amountCents)} · ${transaction.description} · ${category}`;
}

/** `ℹ️ Já registrado: R$ 25,90 · Padaria São José` */
export function duplicateMessage(transaction: RecordedTransaction): string {
  return `ℹ️ Já registrado: ${formatBRL(transaction.amountCents)} · ${transaction.description}`;
}

const BUDGET_ALERT_LINES: Record<
  Exclude<BudgetStatus, "ok">,
  (percent: number, category: string) => string
> = {
  warning: (percent, category) => `⚠️ ${percent}% da meta de ${category}`,
  over: (percent, category) =>
    `🚨 ${percent}% da meta de ${category} (estourou)`,
};

/**
 * Segunda linha da notificação quando a meta está em atenção ou estourou
 * (a partir de 80%); `null` abaixo disso. Mesmas contas da tela de Metas.
 */
export function budgetAlertLine(
  categoryName: string,
  budget: Pick<ApplePayBudget, "limitCents" | "spentCents">,
): string | null {
  const status = budgetStatus(budget.spentCents, budget.limitCents);
  if (status === "ok") return null;
  const percent = budgetPercent(budget.spentCents, budget.limitCents);
  return BUDGET_ALERT_LINES[status](percent, categoryName);
}

/**
 * Meta da categoria do lançamento no mês dele. Sem categoria ou sem meta,
 * `null`. Se a consulta falhar, também `null`: o lançamento já foi gravado, e
 * um 500 ("Não consegui registrar") faria a compra ser lançada de novo à mão.
 */
async function findBudget(
  userId: string,
  transaction: RecordedTransaction,
  deps: ApplePayDeps,
): Promise<ApplePayBudget | null> {
  if (!transaction.category) return null;
  try {
    const amounts = await deps.getBudget(
      userId,
      transaction.category.id,
      toDateKey(transaction.occurredAt),
    );
    if (!amounts) return null;
    return {
      limitCents: amounts.limitCents,
      spentCents: amounts.spentCents,
      percent: budgetPercent(amounts.spentCents, amounts.limitCents),
    };
  } catch (error) {
    deps.onBudgetError(error);
    return null;
  }
}

/**
 * Nome para a descrição do lançamento: sem espaços nas pontas nem repetidos,
 * cortado no limite da coluna.
 */
export function merchantDescription(raw: string): string {
  return raw
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, DESCRIPTION_MAX_LENGTH)
    .trimEnd();
}

/**
 * Fluxo do §5.2: token → rate limit (por token, por minuto e por dia; #74,
 * #85) → corpo (Zod) → valor (§5.4, com o teto) →
 * estabelecimento (§5.3) → data → duplicidade → categoria (§5.5) → insert →
 * meta da categoria (alerta a partir de 80%, inclusive no duplicado).
 * Toda resposta, inclusive de erro, traz uma `message` pronta para a
 * notificação do Atalho. Erros inesperados sobem para a rota responder 500.
 *
 * Nada aqui é logado; o token só passa por `authenticate`.
 */
export async function handleApplePay(
  request: Request,
  deps: ApplePayDeps,
): Promise<ApplePayResult> {
  const token = await deps.authenticate(request);
  if (!token) return reject(401, MESSAGES.unauthorized);
  const { userId } = token;

  // Toda chamada autenticada conta, inclusive as recusadas abaixo e os
  // duplicados. Sem token válido não conta: adivinhar um é inviável.
  const now = deps.now();
  const block = rateLimitBlock(await deps.consumeRateLimit(token.tokenId, now));
  if (block) {
    if (block.first) {
      deps.onRateLimited({
        tokenId: token.tokenId,
        limit: block.limit,
        at: now,
      });
    }
    return reject(429, RATE_LIMIT_MESSAGES[block.limit]);
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return reject(400, MESSAGES.invalidBody);
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return reject(400, parsed.error.issues[0]?.message ?? MESSAGES.invalidBody);
  }
  const body = parsed.data;

  const received = receivedAmount(body.amount);
  const amount = parseAmountToCents(body.amount);
  if (!amount.ok) {
    const message = {
      invalid: invalidAmountMessage,
      negative: negativeAmountMessage,
      foreign_currency: foreignCurrencyMessage,
    }[amount.error](received);
    return reject(400, message);
  }
  if (amount.cents > APPLE_PAY_MAX_CENTS) {
    return reject(400, amountOverLimitMessage(received));
  }

  const merchant = normalizeMerchant(body.merchant);
  if (!merchant.name) {
    return reject(400, invalidMerchantMessage(body.merchant.trim()));
  }

  let occurredAt = now;
  if (body.occurredAt) {
    if (!isoDateTime.safeParse(body.occurredAt).success) {
      return reject(400, MESSAGES.invalidDate);
    }
    occurredAt = new Date(body.occurredAt);
    if (occurredAt.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) {
      return reject(400, MESSAGES.futureDate);
    }
  }

  const result = await deps.record(
    {
      userId,
      amountCents: amount.cents,
      // Sobrou letra ou dígito na normalização, então a descrição não é vazia.
      description: merchantDescription(body.merchant),
      merchantRaw: body.merchant,
      merchantNormalized: merchant.name,
      cardName: body.card,
      occurredAt,
    },
    () => deps.suggestCategory(userId, merchant),
  );

  if (!result.duplicate) deps.onRecorded();

  const { transaction } = result;
  const budget = await findBudget(userId, transaction, deps);
  const alert =
    budget && transaction.category
      ? budgetAlertLine(transaction.category.name, budget)
      : null;
  const headline = result.duplicate
    ? duplicateMessage(transaction)
    : recordedMessage(transaction);

  return {
    status: result.duplicate ? 200 : 201,
    body: {
      id: transaction.id,
      amountCents: transaction.amountCents,
      merchant: transaction.description,
      category: transaction.category,
      budget,
      duplicate: result.duplicate,
      message: alert ? `${headline}\n${alert}` : headline,
    },
  };
}
