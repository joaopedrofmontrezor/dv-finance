import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

import { rawErrorInLogs } from "./eslint/raw-error-in-logs.mjs";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Logs de erro sem a consulta nem os parâmetros do banco (#73).
  rawErrorInLogs,
  // Desliga regras de formatação que conflitam com o Prettier (precisa vir por último).
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
