import { ChevronRight, Smartphone } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";

import { categoryColorClasses } from "@/features/categories/colors";
import { getLastApplePayTransaction } from "@/features/transactions/queries";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";

import {
  parseShortcutAlertDismissed,
  SHORTCUT_ALERT_DISMISSED_COOKIE,
  shortcutStaleDays,
  shortcutStaleMessage,
} from "../stale";
import { DismissShortcutAlertButton } from "./dismiss-shortcut-alert-button";

export const SHORTCUT_SETTINGS_PATH = "/ajustes/atalho";

/**
 * Aviso de Atalho parado na Início (#81): nenhuma compra do Apple Pay há 7
 * dias ou mais. Leva a Ajustes → Atalho do iPhone; o X adia por 7 dias. Some
 * sozinho quando chega uma compra, e nunca aparece para quem não configurou
 * o Atalho.
 */
export async function ShortcutStaleAlert() {
  const user = await requireUser();
  const [last, store] = await Promise.all([
    getLastApplePayTransaction(user.id),
    cookies(),
  ]);
  const days = shortcutStaleDays({
    lastCreatedAt: last?.createdAt ?? null,
    dismissedAt: parseShortcutAlertDismissed(
      store.get(SHORTCUT_ALERT_DISMISSED_COOKIE)?.value,
    ),
    now: new Date(),
  });
  if (days === null) return null;

  return (
    <div className="flex min-h-14 items-center rounded-xl border">
      <Link
        href={SHORTCUT_SETTINGS_PATH}
        className="flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-l-xl p-3 transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-accent"
      >
        <span
          aria-hidden
          className={cn(
            "inline-flex size-9 shrink-0 items-center justify-center rounded-xl",
            categoryColorClasses("amber"),
          )}
        >
          <Smartphone className="size-1/2" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-medium">
            {shortcutStaleMessage(days)}
          </span>
          <span className="text-xs text-muted-foreground">
            Confira o Atalho do iPhone
          </span>
        </span>
        <ChevronRight
          className="size-5 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </Link>
      <DismissShortcutAlertButton />
    </div>
  );
}
