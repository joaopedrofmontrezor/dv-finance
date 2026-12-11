import { describe, expect, it } from "vitest";

import manifest from "./manifest";

describe("manifest", () => {
  const result = manifest();

  it("abre em tela cheia, a partir da home", () => {
    expect(result.display).toBe("standalone");
    expect(result.start_url).toBe("/");
    expect(result.scope).toBe("/");
    expect(result.name).toBe("DV Finance");
    expect(result.short_name).toBeTruthy();
  });

  it("tem cores de tema e de fundo", () => {
    expect(result.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(result.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("tem ícones 192 e 512, e um maskable", () => {
    const icons = result.icons ?? [];

    expect(icons).toContainEqual(
      expect.objectContaining({ sizes: "192x192", purpose: "any" }),
    );
    expect(icons).toContainEqual(
      expect.objectContaining({ sizes: "512x512", purpose: "any" }),
    );
    expect(icons).toContainEqual(
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
    );
  });
});
