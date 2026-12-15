import type { Metadata } from "next";
import { Suspense } from "react";

import { listCategoryOptions } from "@/features/categories/queries";
import { UncategorizedList } from "@/features/transactions/components/uncategorized-list";
import {
  countUncategorized,
  listUncategorized,
  UNCATEGORIZED_LIST_LIMIT,
} from "@/features/transactions/queries";
import { formatRelativeDay } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "A categorizar · DV Finance",
};

export default function UncategorizedPage() {
  return (
    <Suspense
      fallback={
        <p role="status" className="text-sm text-muted-foreground">
          Carregando…
        </p>
      }
    >
      <Uncategorized />
    </Suspense>
  );
}

/**
 * Caixa "A categorizar" (#17): todos os lançamentos sem categoria, de
 * qualquer data, do mais recente para o mais antigo.
 */
async function Uncategorized() {
  const user = await requireUser();
  const [total, transactions, categories] = await Promise.all([
    countUncategorized(user.id),
    listUncategorized(user.id),
    listCategoryOptions(user.id),
  ]);
  const now = new Date();

  return (
    <div className="flex flex-col gap-4">
      {total > 0 && (
        <p className="text-sm text-muted-foreground">
          {total === 1
            ? "1 lançamento sem categoria."
            : `${total} lançamentos sem categoria.`}{" "}
          Toque em um deles para escolher a categoria.
          {total > UNCATEGORIZED_LIST_LIMIT &&
            ` Aparecem os ${UNCATEGORIZED_LIST_LIMIT} mais recentes.`}
        </p>
      )}
      <UncategorizedList
        items={transactions.map((transaction) => ({
          transaction,
          dayLabel: formatRelativeDay(transaction.occurredAt, now),
        }))}
        categories={categories}
      />
    </div>
  );
}
