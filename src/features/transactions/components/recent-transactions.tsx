import { formatRelativeDay } from "@/lib/dates";
import { requireUser } from "@/lib/session";

import { listRecentTransactions } from "../queries";
import { TransactionList } from "./transaction-list";

/** Quantos lançamentos a Início mostra; o restante fica no extrato. */
export const RECENT_TRANSACTIONS_LIMIT = 5;

/** Últimos lançamentos da Início (SPEC §6), de qualquer data. */
export async function RecentTransactions() {
  const user = await requireUser();
  const transactions = await listRecentTransactions(
    user.id,
    RECENT_TRANSACTIONS_LIMIT,
  );
  const now = new Date();

  return (
    <TransactionList
      items={transactions.map((transaction) => ({
        transaction,
        dayLabel: formatRelativeDay(transaction.occurredAt, now),
      }))}
    />
  );
}
