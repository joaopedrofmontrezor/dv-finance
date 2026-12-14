/**
 * Valores compartilhados entre `transactions` e `recurring_rules`. Ficam num
 * arquivo à parte porque `transactions` aponta para `recurring_rules` (FK) e
 * as duas tabelas usam os mesmos tipos: assim não há import circular.
 */

export const TRANSACTION_TYPES = ["income", "expense"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/** Só para saídas (SPEC §3.3). */
export const TRANSACTION_NATURES = ["fixed", "variable"] as const;
export type TransactionNature = (typeof TRANSACTION_NATURES)[number];
