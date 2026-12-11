import { formatRelativeDay } from "@/lib/dates";
import { requireUser } from "@/lib/session";

import { listRecentTransactions } from "../queries";
import { TransactionList } from "./transaction-list";

/**
 * Lista provisória dos últimos lançamentos, para testar o cadastro. O extrato
 * (#10) e a tela Início (#19) substituem.
 */
export async function RecentTransactions() {
  const user = await requireUser();
  const transactions = await listRecentTransactions(user.id);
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
