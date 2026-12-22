"use server";

import { cookies } from "next/headers";

import { requireUser } from "@/lib/session";

import {
  serializeShortcutAlertDismissed,
  SHORTCUT_ALERT_DISMISSED_COOKIE,
  SHORTCUT_ALERT_SNOOZE_MS,
} from "./stale";

/**
 * Dispensa o aviso de Atalho parado da Início por 7 dias (#81). Fica num
 * cookie que expira junto com a dispensa. Gravar o cookie numa Server Action
 * já faz o Next renderizar a página de novo, sem o aviso.
 */
export async function dismissShortcutAlert(): Promise<void> {
  await requireUser();

  const store = await cookies();
  store.set(
    SHORTCUT_ALERT_DISMISSED_COOKIE,
    serializeShortcutAlertDismissed(new Date()),
    {
      path: "/",
      maxAge: SHORTCUT_ALERT_SNOOZE_MS / 1000,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  );
}
