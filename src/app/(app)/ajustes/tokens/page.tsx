import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ApiTokenManager } from "@/features/api-tokens/components/api-token-manager";
import {
  apiTokenBlockedLabel,
  apiTokenUsageLabel,
} from "@/features/api-tokens/labels";
import { listApiTokens } from "@/features/api-tokens/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Tokens de API · DV Finance",
};

export default function ApiTokensPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link
          href="/ajustes"
          className="-ml-1 flex min-h-11 items-center gap-1 self-start rounded-md pr-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Ajustes
        </Link>
        <h2 className="text-xl font-semibold tracking-tight">Tokens de API</h2>
      </div>

      <Suspense fallback={<ApiTokensFallback />}>
        <ApiTokens />
      </Suspense>
    </div>
  );
}

/** Ajustes → Tokens de API: tokens ativos do usuário da sessão. */
async function ApiTokens() {
  const user = await requireUser();
  const tokens = await listApiTokens(user.id);
  const now = new Date();

  return (
    <ApiTokenManager
      tokens={tokens.map((token) => ({
        id: token.id,
        name: token.name,
        prefix: token.prefix,
        usage: apiTokenUsageLabel(token, now),
        blocked: apiTokenBlockedLabel(token.rateLimitedAt, now),
      }))}
    />
  );
}

function ApiTokensFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
