import { LogOut } from "lucide-react";
import { Suspense } from "react";

import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";
import { requireUser } from "@/lib/session";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">DV Finance</h1>
        <Suspense
          fallback={<p className="text-muted-foreground">Carregando…</p>}
        >
          <Greeting />
        </Suspense>
      </div>

      {/* Botão provisório: o "Sair" definitivo vai para Ajustes. */}
      <form action={signOut}>
        <Button type="submit" variant="outline">
          <LogOut aria-hidden />
          Sair
        </Button>
      </form>
    </main>
  );
}

async function Greeting() {
  const user = await requireUser();
  return <p className="text-muted-foreground">Olá, {user.name}!</p>;
}
