"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { getSafeRedirectPath, LOGIN_PATH } from "@/lib/auth-routes";
import { describeError } from "@/lib/errors";

export async function signOut() {
  await endSession();
  redirect(LOGIN_PATH);
}

/**
 * Sai e volta para o login, que depois leva a `next`. Usado quando uma ação
 * pede sessão recente, como cadastrar uma passkey (#75).
 */
export async function signOutAndReturnTo(next: unknown) {
  await endSession();
  const path = getSafeRedirectPath(next);
  redirect(`${LOGIN_PATH}?next=${encodeURIComponent(path)}`);
}

async function endSession() {
  try {
    // Apaga a sessão no banco; o plugin `nextCookies` remove os cookies.
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    // Sessão já expirada ou inexistente: segue para o login do mesmo jeito.
    console.error("[auth] falha ao encerrar a sessão", describeError(error));
  }
}
