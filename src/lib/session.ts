import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { auth } from "@/lib/auth";
import { LOGIN_PATH } from "@/lib/auth-routes";

/**
 * Sessão atual, validada no banco, ou `null`. Memoizada por requisição.
 * Lê `headers()`: com Cache Components, quem chama precisa estar dentro de `<Suspense>`.
 */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

/** Sessão e usuário logado; sem sessão, redireciona para `/login`. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect(LOGIN_PATH);
  return session;
}

/** Usuário logado; sem sessão, redireciona para `/login`. */
export async function requireUser() {
  const session = await requireSession();
  return session.user;
}
