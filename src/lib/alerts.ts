import { describeError } from "@/lib/errors";

/** Checks do Healthchecks.io e a variável com a URL de ping de cada um. */
const CHECK_URL_VARIABLES = {
  recurring: "HEALTHCHECKS_RECURRING_URL",
  "apple-pay": "HEALTHCHECKS_APPLE_PAY_URL",
} as const;

export type AlertCheck = keyof typeof CHECK_URL_VARIABLES;

export type AlertDeps = {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  timeoutMs: number;
};

const defaultDeps = (): AlertDeps => ({
  env: process.env,
  fetch,
  timeoutMs: 3000,
});

/**
 * Avisa que deu certo: o check fica (ou volta a ficar) verde. Sem a variável
 * da URL (local, previews, CI) não faz nada. Nunca lança erro.
 */
export async function reportSuccess(
  check: AlertCheck,
  deps?: Partial<AlertDeps>,
): Promise<void> {
  await ping(check, "", "", deps);
}

/**
 * Avisa uma falha: o Healthchecks.io manda o alerta quando o check muda de
 * estado, então falhas seguidas não repetem o aviso (docs/DEPLOY.md, Alertas).
 * Sem a variável da URL não faz nada. Nunca lança erro.
 */
export async function reportFailure(
  check: AlertCheck,
  label: string,
  errors: unknown[],
  deps?: Partial<AlertDeps>,
): Promise<void> {
  await ping(check, "/fail", failureText(label, errors), deps);
}

/**
 * Texto da falha, uma linha por erro. Vai para um serviço externo, então nem a
 * mensagem do erro entra: a do Postgres pode ter valores (SPEC §9).
 */
export function failureText(label: string, errors: unknown[]): string {
  return [label, ...errors.map(errorLine)].join("\n");
}

function errorLine(error: unknown): string {
  const { name, code, table, constraint } = describeError(error);
  const extra = [
    code && `código ${code}`,
    table && `tabela ${table}`,
    constraint && `restrição ${constraint}`,
  ].filter(Boolean);
  return extra.length > 0 ? `${name} (${extra.join(", ")})` : name;
}

async function ping(
  check: AlertCheck,
  suffix: "" | "/fail",
  body: string,
  overrides?: Partial<AlertDeps>,
): Promise<void> {
  const deps = { ...defaultDeps(), ...overrides };
  const base = deps.env[CHECK_URL_VARIABLES[check]]?.trim();
  if (!base) return;

  try {
    const response = await deps.fetch(`${base.replace(/\/+$/, "")}${suffix}`, {
      method: "POST",
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(deps.timeoutMs),
    });
    if (!response.ok) {
      console.error("[alerts] aviso recusado", {
        check,
        status: response.status,
      });
    }
  } catch (error) {
    // Só o nome: a mensagem de uma URL inválida traz a própria URL, que é
    // secreta (quem a tem consegue mandar avisos falsos).
    const { name } = describeError(error);
    console.error("[alerts] falha ao enviar o aviso", { check, name });
  }
}
