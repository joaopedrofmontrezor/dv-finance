import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import {
  type PasskeyRegistration,
  PasskeyManager,
} from "@/features/passkeys/components/passkey-manager";
import {
  passkeyCreatedLabel,
  passkeyDisplayName,
} from "@/features/passkeys/labels";
import { listPasskeys } from "@/features/passkeys/queries";
import { passkeyConfig } from "@/lib/auth";
import { isSessionFresh } from "@/lib/passkey-config";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Passkeys · DV Finance",
};

export default function PasskeysPage() {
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
        <h2 className="text-xl font-semibold tracking-tight">Passkeys</h2>
      </div>

      <Suspense fallback={<PasskeysFallback />}>
        <Passkeys />
      </Suspense>
    </div>
  );
}

/** Ajustes → Passkeys: passkeys do usuário da sessão (#75). */
async function Passkeys() {
  const { session, user } = await requireSession();
  const passkeys = await listPasskeys(user.id);
  const now = new Date();

  const registration: PasskeyRegistration = !passkeyConfig
    ? "unavailable"
    : isSessionFresh(session.createdAt, now)
      ? "ready"
      : "stale";

  return (
    <PasskeyManager
      registration={registration}
      passkeys={passkeys.map((item) => ({
        id: item.id,
        name: passkeyDisplayName(item.name),
        created: passkeyCreatedLabel(item.createdAt, now),
      }))}
    />
  );
}

function PasskeysFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
