"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { LOGIN_PATH } from "@/lib/auth-routes";
import { describeError } from "@/lib/errors";

export async function signOut() {
  try {
    // Apaga a sessão no banco; o plugin `nextCookies` remove os cookies.
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    // Sessão já expirada ou inexistente: segue para o login do mesmo jeito.
    console.error("[auth] falha ao encerrar a sessão", describeError(error));
  }

  redirect(LOGIN_PATH);
}
