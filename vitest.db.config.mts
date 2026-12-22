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
    // O Postgres em Docker pode ser lento na máquina de desenvolvimento (ex.:
    // Docker Desktop no Windows): o `truncate` do `beforeEach` e os primeiros
    // testes de um arquivo chegam a passar dos 5 s e 10 s padrão do Vitest,
    // sem erro de verdade. 30 s dá folga sem esconder um teste travado.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
