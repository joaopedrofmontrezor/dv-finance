/** O Postgres do `compose.yaml` (e do service container do CI). */
export const DEFAULT_TEST_DATABASE_URL =
  "postgresql://postgres:postgres@127.0.0.1:5433/dv_finance_test";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Banco dos testes de integração. A suíte **apaga tudo** nele, então só aceita
 * um host local e um nome terminado em `_test`: nunca o Neon. Vem só de
 * `TEST_DATABASE_URL`; `DATABASE_URL` e `.env.local` são ignorados.
 *
 * As mensagens não trazem a URL, que tem a senha.
 */
export function resolveTestDatabaseUrl(
  value: string | undefined = process.env.TEST_DATABASE_URL,
): string {
  const raw = value || DEFAULT_TEST_DATABASE_URL;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("TEST_DATABASE_URL não é uma URL válida.");
  }

  if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") {
    throw new Error("TEST_DATABASE_URL precisa começar com postgresql://.");
  }
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      "TEST_DATABASE_URL precisa apontar para um Postgres local: os testes apagam o banco.",
    );
  }
  // O driver aceita `?host=…` por cima do host da URL.
  if (url.search) {
    throw new Error("TEST_DATABASE_URL não pode ter parâmetros (?…).");
  }
  if (!/^\/[a-z0-9_]+_test$/.test(url.pathname)) {
    throw new Error(
      "O banco de TEST_DATABASE_URL precisa terminar em _test: os testes apagam o banco.",
    );
  }
  return raw;
}
