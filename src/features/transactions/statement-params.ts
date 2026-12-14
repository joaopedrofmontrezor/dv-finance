import { z } from "zod";

import {
  addDaysToKey,
  type DateRange,
  getCustomRange,
  getPeriodRange,
  isDateKeyInRange,
  isValidDateKey,
  type Period,
  shiftPeriod,
  rangeLengthInDays,
  shiftRange,
  todayKey,
} from "@/lib/dates";
import type {
  TransactionNature,
  TransactionType,
} from "@/lib/db/schema/transactions";

import { DESCRIPTION_MAX_LENGTH } from "./schemas";

/**
 * Estado do extrato, guardado na URL para sobreviver a um recarregamento
 * (SPEC §6). Os nomes e valores dos parâmetros ficam em pt-BR, como as rotas:
 *
 * `/extrato?periodo=mes&data=2026-12-10&tipo=saida&categoria=<id>&natureza=fixo&busca=uber`
 * `/extrato?periodo=personalizado&de=2026-12-01&ate=2026-12-10`
 *
 * Valor desconhecido ou inválido cai no padrão, sem erro.
 */

export const STATEMENT_PATH = "/extrato";

/** Itens por "página": a lista mostra até isso e oferece "Carregar mais". */
export const STATEMENT_PAGE_SIZE = 200;
/** Teto do `limite` na URL, para um link editado à mão não pedir o banco inteiro. */
export const STATEMENT_MAX_LIMIT = STATEMENT_PAGE_SIZE * 25;

export type StatementPeriod = Period | "custom";

/** Filtro "Sem categoria" (lançamentos "A categorizar"). */
export const UNCATEGORIZED = "none";

export type StatementFilters = {
  type: TransactionType | null;
  /** Id da categoria, `UNCATEGORIZED` ou `null` (todas). */
  category: string | null;
  /** Só faz sentido em saídas: filtrar por fixo/variável já exclui as entradas. */
  nature: TransactionNature | null;
  /** Trecho da descrição; vazio = sem busca. */
  search: string;
};

export type StatementState = {
  period: StatementPeriod;
  /** Dia de referência dos períodos fixos; no personalizado, o início. */
  refKey: string;
  range: DateRange;
  filters: StatementFilters;
  /** Quantos lançamentos mostrar (múltiplo de `STATEMENT_PAGE_SIZE`). */
  limit: number;
};

export const EMPTY_FILTERS: StatementFilters = {
  type: null,
  category: null,
  nature: null,
  search: "",
};

const PERIOD_PARAM: Record<StatementPeriod, string> = {
  day: "dia",
  week: "semana",
  month: "mes",
  year: "ano",
  custom: "personalizado",
};

const TYPE_PARAM: Record<TransactionType, string> = {
  income: "entrada",
  expense: "saida",
};

const NATURE_PARAM: Record<TransactionNature, string> = {
  fixed: "fixo",
  variable: "variavel",
};

const UNCATEGORIZED_PARAM = "sem";

const DEFAULT_PERIOD: Period = "month";

type SearchParams = Record<string, string | string[] | undefined>;

/** Primeiro valor do parâmetro (`?a=1&a=2` → `"1"`). */
function first(params: SearchParams, key: string): string | undefined {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

/** Inverte um mapa `valor interno → parâmetro`. */
function fromParam<T extends string>(
  map: Record<T, string>,
  value: string | undefined,
): T | null {
  const entry = Object.entries(map).find(([, param]) => param === value);
  return entry ? (entry[0] as T) : null;
}

const uuidSchema = z.uuid();

function parseCategory(value: string | undefined): string | null {
  if (value === UNCATEGORIZED_PARAM) return UNCATEGORIZED;
  return value && uuidSchema.safeParse(value).success ? value : null;
}

/** Busca sem espaços nas pontas e no tamanho máximo de uma descrição. */
export function normalizeSearch(value: string | undefined): string {
  return (value ?? "").trim().slice(0, DESCRIPTION_MAX_LENGTH);
}

function parseLimit(value: string | undefined): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= STATEMENT_PAGE_SIZE) {
    return STATEMENT_PAGE_SIZE;
  }
  const rounded = Math.ceil(parsed / STATEMENT_PAGE_SIZE) * STATEMENT_PAGE_SIZE;
  return Math.min(rounded, STATEMENT_MAX_LIMIT);
}

function validKey(value: string | undefined): string | null {
  return value && isValidDateKey(value) ? value : null;
}

/** Estado de um período fixo com o dia de referência. */
function fixedPeriod(period: Period, refKey: string) {
  return { period, refKey, range: getPeriodRange(period, refKey) };
}

/**
 * Lê o estado dos `searchParams` da página. Sem parâmetros, é o mês atual sem
 * filtros. "Hoje" é sempre o de São Paulo.
 */
export function parseStatementParams(
  params: SearchParams,
  now: Date = new Date(),
): StatementState {
  const today = todayKey(now);
  const period = fromParam(PERIOD_PARAM, first(params, "periodo"));

  let base: Pick<StatementState, "period" | "refKey" | "range">;
  if (period === "custom") {
    // Só uma das pontas válida vira um dia só; nenhuma, o mês atual.
    const from = validKey(first(params, "de"));
    const to = validKey(first(params, "ate"));
    if (from || to) {
      const range = getCustomRange(from ?? to!, to ?? from!);
      base = { period, refKey: range.startKey, range };
    } else {
      base = fixedPeriod(DEFAULT_PERIOD, today);
    }
  } else {
    base = fixedPeriod(
      period ?? DEFAULT_PERIOD,
      validKey(first(params, "data")) ?? today,
    );
  }

  return {
    ...base,
    filters: {
      type: fromParam(TYPE_PARAM, first(params, "tipo")),
      category: parseCategory(first(params, "categoria")),
      nature: fromParam(NATURE_PARAM, first(params, "natureza")),
      search: normalizeSearch(first(params, "busca")),
    },
    limit: parseLimit(first(params, "limite")),
  };
}

/** Endereço do extrato para um estado. Filtros vazios e o limite padrão ficam de fora. */
export function statementHref(state: StatementState): string {
  const params = new URLSearchParams();
  params.set("periodo", PERIOD_PARAM[state.period]);
  if (state.period === "custom") {
    params.set("de", state.range.startKey);
    params.set("ate", state.range.endKey);
  } else {
    params.set("data", state.refKey);
  }

  const { type, category, nature, search } = state.filters;
  if (type) params.set("tipo", TYPE_PARAM[type]);
  if (category) {
    params.set(
      "categoria",
      category === UNCATEGORIZED ? UNCATEGORIZED_PARAM : category,
    );
  }
  if (nature) params.set("natureza", NATURE_PARAM[nature]);
  if (search) params.set("busca", search);
  if (state.limit > STATEMENT_PAGE_SIZE) {
    params.set("limite", String(state.limit));
  }

  return `${STATEMENT_PATH}?${params}`;
}

/**
 * Troca o tipo de período mantendo o lugar no calendário: se hoje está no
 * período que estava na tela, usa hoje; senão, o primeiro dia dele. O
 * personalizado começa igual ao período que estava na tela.
 */
export function withPeriod(
  state: StatementState,
  period: StatementPeriod,
  now: Date = new Date(),
): StatementState {
  if (period === state.period) return state;
  const common = { filters: state.filters, limit: STATEMENT_PAGE_SIZE };

  if (period === "custom") {
    return {
      ...common,
      period,
      refKey: state.range.startKey,
      range: state.range,
    };
  }

  const today = todayKey(now);
  const refKey = isDateKeyInRange(today, state.range)
    ? today
    : state.range.startKey;
  return { ...common, ...fixedPeriod(period, refKey) };
}

/** Período anterior (`-1`) ou seguinte (`1`), para as setas ‹ ›. */
export function shiftStatement(
  state: StatementState,
  direction: 1 | -1,
): StatementState {
  const common = { filters: state.filters, limit: STATEMENT_PAGE_SIZE };

  if (state.period === "custom") {
    const range = shiftRange(state.range, direction);
    return { ...common, period: "custom", refKey: range.startKey, range };
  }
  return {
    ...common,
    ...fixedPeriod(
      state.period,
      shiftPeriod(state.period, state.refKey, direction),
    ),
  };
}

/** Intervalo personalizado escolhido nos campos de data. */
export function withCustomRange(
  state: StatementState,
  fromKey: string,
  toKey: string,
): StatementState {
  const range = getCustomRange(fromKey, toKey);
  return {
    period: "custom",
    refKey: range.startKey,
    range,
    filters: state.filters,
    limit: STATEMENT_PAGE_SIZE,
  };
}

/**
 * Muda filtros e busca. A lista volta ao primeiro "lote". Filtrar por
 * fixo/variável só existe em saídas, então escolher "Entradas" limpa esse
 * filtro.
 */
export function withFilters(
  state: StatementState,
  changes: Partial<StatementFilters>,
): StatementState {
  const filters = { ...state.filters, ...changes };
  if (filters.type === "income") filters.nature = null;
  filters.search = normalizeSearch(filters.search);
  return { ...state, filters, limit: STATEMENT_PAGE_SIZE };
}

/** Se o período na tela contém hoje (em São Paulo). Sem hoje, aparece o botão "Hoje". */
export function containsToday(
  state: StatementState,
  now: Date = new Date(),
): boolean {
  return isDateKeyInRange(todayKey(now), state.range);
}

/**
 * Botão "Hoje": volta ao período que contém hoje, com o mesmo tipo de período
 * e os mesmos filtros. No personalizado, mantém o número de dias e termina
 * hoje (um intervalo de 10 dias vira os últimos 10 dias).
 */
export function withToday(
  state: StatementState,
  now: Date = new Date(),
): StatementState {
  const today = todayKey(now);
  const common = { filters: state.filters, limit: STATEMENT_PAGE_SIZE };

  if (state.period === "custom") {
    const range = {
      startKey: addDaysToKey(today, 1 - rangeLengthInDays(state.range)),
      endKey: today,
    };
    return { ...common, period: "custom", refKey: range.startKey, range };
  }
  return { ...common, ...fixedPeriod(state.period, today) };
}

/** Mais um lote de lançamentos ("Carregar mais"). */
export function withMoreItems(state: StatementState): StatementState {
  return {
    ...state,
    limit: Math.min(state.limit + STATEMENT_PAGE_SIZE, STATEMENT_MAX_LIMIT),
  };
}

/** Quantos filtros do painel estão ativos (a busca fica fora: está sempre à vista). */
export function countActiveFilters(filters: StatementFilters): number {
  return [filters.type, filters.category, filters.nature].filter(
    (value) => value !== null,
  ).length;
}
