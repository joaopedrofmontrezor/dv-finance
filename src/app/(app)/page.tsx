import { Suspense } from "react";

import { RecentTransactions } from "@/features/transactions/components/recent-transactions";
import { UncategorizedCard } from "@/features/transactions/components/uncategorized-card";
import { requireUser } from "@/lib/session";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <Suspense fallback={<p className="text-muted-foreground">Olá!</p>}>
        <Greeting />
      </Suspense>

      {/* Só aparece com lançamentos sem categoria; carregando, não ocupa espaço. */}
      <Suspense fallback={null}>
        <UncategorizedCard />
      </Suspense>

      {/* Provisório: o resumo do mês e o restante da tela vêm na #19. */}
      <section
        aria-labelledby="recent-transactions"
        className="flex flex-col gap-3"
      >
        <h2 id="recent-transactions" className="text-base font-semibold">
          Últimos lançamentos
        </h2>
        <Suspense
          fallback={
            <p role="status" className="text-sm text-muted-foreground">
              Carregando…
            </p>
          }
        >
          <RecentTransactions />
        </Suspense>
      </section>
    </div>
  );
}

async function Greeting() {
  const user = await requireUser();
  return <p className="text-muted-foreground">Olá, {user.name}!</p>;
}
