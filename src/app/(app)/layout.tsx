import { cookies } from "next/headers";
import { Suspense } from "react";

import { AppHeader } from "@/components/app-shell/app-header";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { HideValuesProvider } from "@/components/hide-values-provider";
import { HIDE_VALUES_COOKIE, parseHideValues } from "@/lib/hide-values";
import { requireUser } from "@/lib/session";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // Sem `await`: a promise desce até o botão de olho e o <Money>, que estão
  // em <Suspense>. Assim o shell continua pré-renderizado.
  const initialHidden = cookies().then((store) =>
    parseHideValues(store.get(HIDE_VALUES_COOKIE)?.value),
  );

  return (
    <HideValuesProvider initialHidden={initialHidden}>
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
    </HideValuesProvider>
  );
}

/**
 * O shell não mostra dados e é pré-renderizado; o conteúdo só aparece com a
 * sessão validada no banco (o `proxy.ts` só confere se o cookie existe).
 */
async function Authenticated({ children }: { children: React.ReactNode }) {
  await requireUser();
  return children;
}

function ContentFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
