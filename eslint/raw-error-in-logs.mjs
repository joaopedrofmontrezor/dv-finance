// Logs de erro sem a consulta nem os parâmetros do banco (SPEC §9, #73): o erro
// do Drizzle traz os dois na mensagem e na stack. Recusa passar o erro cru (ou a
// mensagem, a stack, a causa dele) para `console.error`/`console.warn`.
// Testada em `src/lib/errors-lint.test.ts`.

const CONSOLE_ERROR =
  "CallExpression[callee.object.name='console'][callee.property.name=/^(error|warn)$/]";
const ERROR_NAME = "/^(e|err|error|cause)$/";
const MESSAGE =
  "Passe o erro por describeError() (ou formatError(), nos scripts), de @/lib/errors: o erro do banco traz a consulta e os parâmetros.";

const selectors = [
  // console.error("…", error) / console.error("…", error.message)
  `${CONSOLE_ERROR} > Identifier.arguments`,
  `${CONSOLE_ERROR} > MemberExpression.arguments`,
  // …${error.message}…, (error as Error).stack, error.cause
  `${CONSOLE_ERROR} MemberExpression[property.name=/^(message|stack|cause|detail)$/]`,
  // `…${error}`, "…" + error, cond ? x : error, [error], ...error
  `${CONSOLE_ERROR} :matches(TemplateLiteral, ConditionalExpression, BinaryExpression, LogicalExpression, ArrayExpression, SpreadElement) > Identifier[name=${ERROR_NAME}]`,
  // { error } / { cause: error }
  `${CONSOLE_ERROR} Property > Identifier.value[name=${ERROR_NAME}]`,
];

/** @type {import("eslint").Linter.Config} */
export const rawErrorInLogs = {
  name: "dv-finance/raw-error-in-logs",
  files: ["src/**/*.{ts,tsx}", "scripts/**/*.ts"],
  ignores: [
    // Exceções explícitas. Roda no navegador e não envolve o banco:
    "src/components/service-worker-register.tsx",
  ],
  rules: {
    "no-restricted-syntax": [
      "error",
      ...selectors.map((selector) => ({ selector, message: MESSAGE })),
    ],
  },
};
