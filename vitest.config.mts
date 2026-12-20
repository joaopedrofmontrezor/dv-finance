import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // Reaproveita os workers entre arquivos: as bibliotecas são importadas uma
    // vez por worker, e não uma vez por arquivo (171 s → 49 s, ver #79). Em
    // troca, um teste não pode deixar estado global ou de módulo alterado.
    isolate: false,
    // Rede de segurança para o item acima: desfaz `vi.stubGlobal` e
    // `vi.spyOn` antes de cada teste, mesmo se o arquivo esquecer.
    unstubGlobals: true,
    restoreMocks: true,
  },
});
