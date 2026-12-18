import { Linter } from "eslint";
import { describe, expect, it } from "vitest";

import { rawErrorInLogs } from "../../eslint/raw-error-in-logs.mjs";

/**
 * A regra do `eslint.config.mjs` que recusa logar o erro cru (#73). O
 * `pnpm lint` aplica a regra no código; aqui conferimos que ela pega o que deve.
 * Roda só esta regra (a config inteira do Next leva ~20 s para carregar), com
 * o parser padrão: os exemplos são JavaScript puro.
 */
const linter = new Linter();
const config = [{ files: ["**/*.{ts,tsx}"] }, rawErrorInLogs];

function rawErrorReports(
  body: string,
  filename = "src/features/example/actions.ts",
) {
  const code = `
import { describeError, formatError } from "@/lib/errors";

export function run(work, label) {
  try {
    work();
  } catch (error) {
    ${body}
  }
}
`;
  return linter
    .verify(code, config, filename)
    .filter((message) => message.ruleId === "no-restricted-syntax");
}

describe("regra de lint: erro cru em console.error/console.warn", () => {
  it.each([
    'console.error("[x] falhou", error);',
    'console.warn("[x] falhou", error);',
    'console.error("[x] falhou", error.message);',
    'console.error("[x] falhou", error.cause);',
    'console.error("[x] falhou", { error });',
    'console.error("[x] falhou", { cause: error });',
    'console.error("[x] falhou", [error]);',
    "console.error(`[x] falhou: ${error}`);",
    "console.error(`[x] falhou: ${error.message}`);",
    "console.error(`[x] ${error instanceof Error ? error.message : error}`);",
    'console.error("[x] falhou: " + error);',
    'console.error("[x] falhou", describeError(error), error.stack);',
  ])("recusa %s", (body) => {
    expect(rawErrorReports(body)).not.toHaveLength(0);
  });

  it.each([
    'console.error("[x] falhou", describeError(error));',
    "console.error(`\\nErro: ${formatError(error)}`);",
    'console.error("[x] falhou");',
    "console.error(`[x] falhou em ${label}`);",
    'console.info("[x] concluído", { label });',
  ])("aceita %s", (body) => {
    expect(rawErrorReports(body)).toHaveLength(0);
  });

  it("vale também nos scripts", () => {
    const reports = rawErrorReports(
      'console.error("falhou", error);',
      "scripts/example.ts",
    );

    expect(reports).not.toHaveLength(0);
  });

  it("o service worker fica de fora (exceção explícita)", () => {
    const reports = rawErrorReports(
      'console.error("falhou", error);',
      "src/components/service-worker-register.tsx",
    );

    expect(reports).toHaveLength(0);
  });
});
