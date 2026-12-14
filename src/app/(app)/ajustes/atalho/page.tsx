import { ChevronLeft, Info, KeyRound } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { CopyField } from "@/components/copy-field";
import { Money } from "@/components/money";
import { Button } from "@/components/ui/button";
import { ShortcutSteps } from "@/features/shortcut/components/shortcut-steps";
import {
  APPLE_PAY_ENDPOINT_PATH,
  shortcutEndpoint,
} from "@/features/shortcut/endpoint";
import { getLastApplePayTransaction } from "@/features/transactions/queries";
import { formatRelativeDateTime } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Atalho do iPhone · DV Finance",
};

export default function ShortcutPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Link
          href="/ajustes"
          className="-ml-1 flex min-h-11 items-center gap-1 self-start rounded-md pr-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Ajustes
        </Link>
        <h2 className="text-xl font-semibold tracking-tight">
          Atalho do iPhone
        </h2>
      </div>

      <p className="text-sm text-muted-foreground">
        Uma automação do app Atalhos envia cada compra feita com Apple Pay para
        o DV Finance, que registra o gasto e já sugere a categoria.
      </p>

      <Suspense fallback={<ShortcutStatusFallback />}>
        <ShortcutStatus />
      </Suspense>

      <ShortcutSteps />
    </div>
  );
}

/** Último registro recebido, URL do endpoint e acesso ao token. */
async function ShortcutStatus() {
  const user = await requireUser();
  const [last, requestHeaders] = await Promise.all([
    getLastApplePayTransaction(user.id),
    headers(),
  ]);
  const endpoint = shortcutEndpoint(
    {
      host: requestHeaders.get("host"),
      forwardedHost: requestHeaders.get("x-forwarded-host"),
      forwardedProto: requestHeaders.get("x-forwarded-proto"),
    },
    process.env,
  );
  const now = new Date();

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="last-heading" className="flex flex-col gap-3">
        <h3 id="last-heading" className="text-sm font-medium">
          Último registro recebido
        </h3>
        {last ? (
          <div className="flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate">{last.description}</span>
              <span className="text-xs text-muted-foreground">
                {formatRelativeDateTime(last.createdAt, now)}
              </span>
            </span>
            <Money cents={last.amountCents} type="expense" />
          </div>
        ) : (
          <p className="rounded-xl border px-3 py-3 text-sm text-muted-foreground">
            Nenhuma compra recebida pelo Atalho ainda. Depois de configurar,
            faça uma compra com Apple Pay e volte aqui.
          </p>
        )}
      </section>

      <section
        aria-labelledby="endpoint-heading"
        className="flex flex-col gap-3"
      >
        <h3 id="endpoint-heading" className="sr-only">
          Endereço e token
        </h3>
        {endpoint ? (
          <CopyField
            label="URL do endpoint"
            value={endpoint.url}
            copyLabel="Copiar URL"
            copiedMessage="URL copiada."
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            Não consegui descobrir o endereço deste app. A URL é o endereço do
            app seguido de{" "}
            <span className="font-mono">{APPLE_PAY_ENDPOINT_PATH}</span>.
          </p>
        )}
        {endpoint && !endpoint.isProduction ? (
          <p className="flex gap-2 text-xs text-muted-foreground">
            <Info className="mt-px size-3.5 shrink-0" aria-hidden />
            Esta é uma URL de teste. Configure o Atalho pelo app de produção.
          </p>
        ) : null}

        <Button asChild variant="outline" className="h-11">
          <Link href="/ajustes/tokens">
            <KeyRound aria-hidden />
            Gerar token
          </Link>
        </Button>
      </section>
    </div>
  );
}

function ShortcutStatusFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
