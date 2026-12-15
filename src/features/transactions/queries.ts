import {
  and,
  count,
  desc,
  eq,
  gte,
  isNull,
  lt,
  type SQL,
  sql,
} from "drizzle-orm";

import { APP_TIME_ZONE, type DateRange, rangeToInstants } from "@/lib/dates";
import { db } from "@/lib/db";
import { categories, transactions } from "@/lib/db/schema";

import { searchCondition } from "./search";
import { similarUncategorizedConditions, type SimilarSource } from "./similar";
import type { DayTypeTotal } from "./statement";
import { type StatementFilters, UNCATEGORIZED } from "./statement-params";

/** Lançamento como a lista e o formulário de edição precisam. */
export type TransactionListItem = Awaited<
  ReturnType<typeof listRecentTransactions>
>[number];

/** Colunas da lista, com a categoria (só se for do mesmo usuário). */
function selectListItems(userId: string) {
  return db
    .select({
      id: transactions.id,
      type: transactions.type,
      amountCents: transactions.amountCents,
      description: transactions.description,
      categoryId: transactions.categoryId,
      nature: transactions.nature,
      occurredAt: transactions.occurredAt,
      source: transactions.source,
      notes: transactions.notes,
      category: {
        id: categories.id,
        name: categories.name,
        type: categories.type,
        icon: categories.icon,
        color: categories.color,
        key: categories.key,
      },
    })
    .from(transactions)
    .leftJoin(
      categories,
      and(
        eq(categories.id, transactions.categoryId),
        eq(categories.userId, userId),
      ),
    );
}

/** Do mais recente para o mais antigo; empate (mesmo instante) pelo cadastro. */
const NEWEST_FIRST = [
  desc(transactions.occurredAt),
  desc(transactions.createdAt),
] as const;

/**
 * Últimos lançamentos do usuário, do mais recente para o mais antigo. O
 * `userId` vem sempre da sessão.
 */
export async function listRecentTransactions(userId: string, limit = 20) {
  return selectListItems(userId)
    .where(eq(transactions.userId, userId))
    .orderBy(...NEWEST_FIRST)
    .limit(limit);
}

/** Quantos itens a lista "A categorizar" mostra; o contador diz o total. */
export const UNCATEGORIZED_LIST_LIMIT = 200;

/** Quantos lançamentos do usuário estão "A categorizar" (sem categoria). */
export async function countUncategorized(userId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(transactions)
    .where(
      and(eq(transactions.userId, userId), isNull(transactions.categoryId)),
    );
  return row?.total ?? 0;
}

/**
 * Lançamentos "A categorizar" de qualquer data, do mais recente para o mais
 * antigo. O `userId` vem sempre da sessão.
 */
export async function listUncategorized(
  userId: string,
  limit = UNCATEGORIZED_LIST_LIMIT,
) {
  return selectListItems(userId)
    .where(
      and(eq(transactions.userId, userId), isNull(transactions.categoryId)),
    )
    .orderBy(...NEWEST_FIRST)
    .limit(limit);
}

/**
 * Quantos outros lançamentos sem categoria há no mesmo estabelecimento do
 * lançamento de referência (a regra fica em `similar.ts`).
 */
export async function countSimilarUncategorized(
  userId: string,
  source: SimilarSource,
): Promise<number> {
  const conditions = similarUncategorizedConditions(userId, source);
  if (!conditions) return 0;

  const [row] = await db
    .select({ total: count() })
    .from(transactions)
    .where(conditions);
  return row?.total ?? 0;
}

/** O que o extrato consulta: o intervalo de dias e os filtros. */
export type StatementQuery = { range: DateRange; filters: StatementFilters };

/** Condições do extrato; sempre começa pelo usuário da sessão. */
function statementConditions(userId: string, query: StatementQuery): SQL[] {
  const { start, end } = rangeToInstants(query.range);
  const { type, category, nature, search } = query.filters;

  const conditions = [
    eq(transactions.userId, userId),
    gte(transactions.occurredAt, start),
    lt(transactions.occurredAt, end),
  ];
  if (type) conditions.push(eq(transactions.type, type));
  if (category === UNCATEGORIZED) {
    conditions.push(isNull(transactions.categoryId));
  } else if (category) {
    conditions.push(eq(transactions.categoryId, category));
  }
  if (nature) conditions.push(eq(transactions.nature, nature));
  if (search)
    conditions.push(searchCondition(transactions.description, search));
  return conditions;
}

/**
 * Lançamentos do extrato, do mais recente para o mais antigo, até `limit`.
 * `hasMore` diz se ficou algum de fora ("Carregar mais").
 */
export async function listStatementTransactions(
  userId: string,
  query: StatementQuery,
  limit: number,
) {
  const rows = await selectListItems(userId)
    .where(and(...statementConditions(userId, query)))
    .orderBy(...NEWEST_FIRST)
    .limit(limit + 1);

  return { items: rows.slice(0, limit), hasMore: rows.length > limit };
}

/** Dia do lançamento em São Paulo (`yyyy-mm-dd`). Fuso fixo, escrito no SQL. */
const occurredOnDay = sql<string>`to_char(${transactions.occurredAt} at time zone ${sql.raw(`'${APP_TIME_ZONE}'`)}, 'YYYY-MM-DD')`;

/**
 * Soma das entradas e das saídas de cada dia do extrato, com os mesmos
 * filtros. Dá o resumo do período e o saldo de cada dia, contando todos os
 * lançamentos, não só os carregados na lista.
 */
export async function listStatementDayTotals(
  userId: string,
  query: StatementQuery,
): Promise<DayTypeTotal[]> {
  return db
    .select({
      dateKey: occurredOnDay,
      type: transactions.type,
      // `sum` de integer volta como bigint (texto); cabe com folga num number.
      totalCents: sql<number>`sum(${transactions.amountCents})`.mapWith(Number),
    })
    .from(transactions)
    .where(and(...statementConditions(userId, query)))
    .groupBy(occurredOnDay, transactions.type);
}

/**
 * Último lançamento recebido pelo Atalho do iPhone, pelo momento do registro
 * (`created_at`), não pela data da compra. Em Ajustes → Atalho do iPhone,
 * confirma que a automação está funcionando. O `userId` vem sempre da sessão.
 */
export async function getLastApplePayTransaction(userId: string) {
  const [last] = await db
    .select({
      id: transactions.id,
      amountCents: transactions.amountCents,
      description: transactions.description,
      createdAt: transactions.createdAt,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.source, "apple_pay"),
      ),
    )
    .orderBy(desc(transactions.createdAt))
    .limit(1);

  return last ?? null;
}
