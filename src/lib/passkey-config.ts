// Usa BETTER_AUTH_URL e VERCEL_ENV (aceita `process.env`).
type PasskeyEnv = Record<string, string | undefined>;

export type PasskeyConfig = {
  /** Domínio ao qual as passkeys ficam presas (ex.: `dv-finance.vercel.app`). */
  rpID: string;
  /** Única origem aceita no cadastro e no login (ex.: `https://dv-finance.vercel.app`). */
  origin: string;
};

/**
 * Onde a passkey funciona (SPEC §9, docs/DEPLOY.md "Passkeys"): só no host do
 * `BETTER_AUTH_URL`, ou seja, Production e `localhost`.
 *
 * A passkey fica presa a um domínio (o `rpID`). Nas previews cada deploy tem um
 * host próprio sob `vercel.app`, que está na Public Suffix List e não pode ser
 * `rpID`; uma passkey cadastrada num preview só valeria naquele host. Por isso,
 * nas previews e sem `BETTER_AUTH_URL`, devolve `null`: a interface esconde a
 * passkey e o servidor recusa as cerimônias.
 */
export function resolvePasskeyConfig(env: PasskeyEnv): PasskeyConfig | null {
  if (env.VERCEL_ENV === "preview") return null;
  if (!env.BETTER_AUTH_URL) return null;

  let url: URL;
  try {
    url = new URL(env.BETTER_AUTH_URL);
  } catch {
    return null;
  }

  return { rpID: url.hostname, origin: url.origin };
}

/**
 * Por quanto tempo, depois de entrar, a sessão pode cadastrar uma passkey. O
 * plugin exige sessão "fresca" (`session.freshAge`): quem rouba um cookie de
 * sessão de 60 dias não consegue cadastrar a própria passkey na conta.
 */
export const SESSION_FRESH_AGE_SECONDS = 60 * 60 * 24;

/** Se a sessão, criada em `createdAt`, ainda pode cadastrar uma passkey. */
export function isSessionFresh(
  createdAt: Date,
  now: Date = new Date(),
): boolean {
  return now.getTime() - createdAt.getTime() < SESSION_FRESH_AGE_SECONDS * 1000;
}
