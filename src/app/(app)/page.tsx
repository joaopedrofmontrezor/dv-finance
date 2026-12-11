import { Suspense } from "react";

import { PagePlaceholder } from "@/components/app-shell/page-placeholder";
import { requireUser } from "@/lib/session";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col gap-2">
      <Suspense fallback={<p className="text-muted-foreground">Olá!</p>}>
        <Greeting />
      </Suspense>
      <PagePlaceholder description="Resumo do mês, metas em atenção e últimos lançamentos." />
    </div>
  );
}

async function Greeting() {
  const user = await requireUser();
  return <p className="text-muted-foreground">Olá, {user.name}!</p>;
}
