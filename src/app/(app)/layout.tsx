import { Suspense } from "react";

import { AppHeader } from "@/components/app-shell/app-header";
import { BottomNav } from "@/components/app-shell/bottom-nav";
import { requireUser } from "@/lib/session";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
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
