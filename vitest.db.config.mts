import { defineConfig } from "vitest/config";

// Testes de integração com um Postgres de verdade (#76): `pnpm test:db`.
// Config independente: não herda nada do `vitest.config.mts`.
export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.db.test.ts"],
    globalSetup: ["./src/test/db/global-setup.ts"],
    setupFiles: ["./src/test/db/setup.ts"],
    // Ao contrário da suíte normal: aqui há `vi.mock`, e cada arquivo precisa
    // dos próprios módulos para um mock não vazar para outro. Para acelerar as
    // importações, não use `deps.optimizer`: ele duplica o driver do Neon, e o
    // Drizzle deixa de abrir transações de verdade, sem avisar.
    isolate: true,
    // Um arquivo por vez: todos usam o mesmo banco, limpo antes de cada teste.
    fileParallelism: false,
    unstubGlobals: true,
    restoreMocks: true,
  },
});
