import { z } from "zod";

import type { SuggestedCategory } from "@/features/categorization/suggest";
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

export type ApplePayDeps = {
  /** Dono do token de API, ou `null` (ausente, inválido ou revogado). */
  authenticate: (request: Request) => Promise<string | null>;
  suggestCategory: (
    userId: string,
    merchant: NormalizedMerchant,
  ) => Promise<SuggestedCategory | null>;
  record: RecordApplePay;
  /** Chamado só quando um lançamento novo foi inserido. */
  onRecorded: () => void;
  now: () => Date;
};

export type ApplePayResponseBody =
  | {
      id: string;
      amountCents: number;
      merchant: string;
      category: SuggestedCategory | null;
      duplicate: boolean;
      message: string;
    }
  | { message: string };

export type ApplePayResult = { status: number; body: ApplePayResponseBody };

const reject = (status: number, message: string): ApplePayResult => ({
  status,
  body: { message },
});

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
 * Fluxo do §5.2: token → corpo (Zod) → valor (§5.4, com o teto) →
 * estabelecimento (§5.3) → data → duplicidade → categoria (§5.5) → insert.
 * Toda resposta, inclusive de erro, traz uma `message` pronta para a
 * notificação do Atalho. Erros inesperados sobem para a rota responder 500.
 *
 * Nada aqui é logado; o token só passa por `authenticate`.
 */
export async function handleApplePay(
  request: Request,
  deps: ApplePayDeps,
): Promise<ApplePayResult> {
  const userId = await deps.authenticate(request);
  if (!userId) return reject(401, MESSAGES.unauthorized);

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

  const now = deps.now();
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
  return {
    status: result.duplicate ? 200 : 201,
    body: {
      id: transaction.id,
      amountCents: transaction.amountCents,
      merchant: transaction.description,
      category: transaction.category,
      duplicate: result.duplicate,
      message: result.duplicate
        ? duplicateMessage(transaction)
        : recordedMessage(transaction),
    },
  };
}
