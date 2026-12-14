import { cookies } from "next/headers";
import { after } from "next/server";
import { Suspense } from "react";

import { AppHeader } from "@/components/app-shell/app-header";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { HideValuesProvider } from "@/components/hide-values-provider";
import {
  type CategoryOptionsByType,
  listCategoryOptions,
} from "@/features/categories/queries";
import { runDailyRecurring } from "@/features/recurring/generate";
import { TransactionDrawerProvider } from "@/features/transactions/components/transaction-drawer";
import { HIDE_VALUES_COOKIE, parseHideValues } from "@/lib/hide-values";
import { getSession, requireUser } from "@/lib/session";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Sem `await`: a promise desce até o botão de olho e o <Money>, que estão
  // em <Suspense>. Assim o shell continua pré-renderizado.
  const initialHidden = cookies().then((store) =>
    parseHideValues(store.get(HIDE_VALUES_COOKIE)?.value),
  );
  // Idem: só o drawer de lançamento, quando aberto, lê as categorias.
  const categoryOptions = loadCategoryOptions();

  return (
    <HideValuesProvider initialHidden={initialHidden}>
      <TransactionDrawerProvider categories={categoryOptions}>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col md:border-x">
          <AppHeader />

          {/* Espaço embaixo para o conteúdo não ficar atrás da barra inferior. */}
          <main className="flex flex-1 flex-col pt-4 px-safe pb-[calc(var(--bottom-nav-height)+env(safe-area-inset-bottom)+1rem)]">
            <Suspense fallback={<ContentFallback />}>
              <Authenticated>{children}</Authenticated>
            </Suspense>
          </main>

          <BottomNav />
        </div>
      </TransactionDrawerProvider>
    </HideValuesProvider>
  );
}

/**
 * Categorias do formulário de lançamento. Sem sessão, devolve listas vazias: o
 * redirecionamento para o login fica com o `<Authenticated>`.
 */
async function loadCategoryOptions(): Promise<CategoryOptionsByType> {
  const session = await getSession();
  if (!session) return { expense: [], income: [] };
  return listCategoryOptions(session.user.id);
}

/**
 * O shell não mostra dados e é pré-renderizado; o conteúdo só aparece com a
 * sessão validada no banco (o `proxy.ts` só confere se o cookie existe).
 *
 * Também gera os recorrentes vencidos (SPEC §8): no máximo uma vez por dia por
 * usuário e depois da resposta, sem atrasar a página. O que for gerado aparece
 * na próxima navegação.
 */
async function Authenticated({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // O `after` de um Server Component não pode ler a sessão: o id vai pronto.
  after(() => runDailyRecurring(user.id));
  return children;
}

function ContentFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
