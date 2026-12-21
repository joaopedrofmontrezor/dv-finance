type SessionUser = { id: string };

let currentUser: SessionUser | null = null;

/** Define quem está logado: é o que o `requireUser()` simulado devolve. */
export function signInAs(user: SessionUser | null) {
  currentUser = user;
}

/** Substitui o `requireUser()` de `@/lib/session` (ver `setup.ts`). */
export async function requireTestUser(): Promise<SessionUser> {
  if (!currentUser) throw new Error("Teste sem usuário: chame signInAs().");
  return currentUser;
}
