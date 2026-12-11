import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * O Safari do iOS dá zoom ao focar campos com fonte < 16px. Os campos do
 * shadcn vêm com `md:text-sm`, que vale no iPhone deitado (> 768px): por isso
 * a fonte só pode diminuir com `pointer-fine:` (mouse/trackpad). Este teste
 * pega a regressão se um componente for reinstalado pela CLI do shadcn.
 */
const UI_DIR = join(import.meta.dirname, "ui");
const FIELD_SLOTS = /data-slot="(input|textarea|native-select|select)"/;
// Classe que diminui a fonte, com ou sem variantes (`md:text-sm`, `text-xs`...).
const SMALL_TEXT = /(?:^|[\s"'`])((?:[\w-]+:)*text-(?:xs|sm))(?=[\s"'`])/g;
// Variantes que não mexem na fonte do campo em si.
const IGNORED_VARIANTS = ["file:", "placeholder:"];

function fieldFiles() {
  return readdirSync(UI_DIR)
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => ({
      file,
      source: readFileSync(join(UI_DIR, file), "utf8"),
    }))
    .filter(({ source }) => /<(input|textarea|select)\b/.test(source))
    .filter(({ source }) => FIELD_SLOTS.test(source));
}

describe("fonte dos campos de formulário", () => {
  const files = fieldFiles();

  it("encontra os campos do shadcn", () => {
    expect(files.map(({ file }) => file)).toContain("input.tsx");
  });

  it.each(files)(
    "$file não diminui a fonte em telas de toque",
    ({ source }) => {
      const offending = [...source.matchAll(SMALL_TEXT)]
        .map(([, cls]) => cls)
        .filter((cls) => !cls.includes("pointer-fine:"))
        .filter((cls) => !IGNORED_VARIANTS.some((v) => cls.startsWith(v)));

      expect(offending).toEqual([]);
    },
  );
});
