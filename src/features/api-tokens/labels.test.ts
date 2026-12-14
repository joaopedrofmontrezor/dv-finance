import { describe, expect, it } from "vitest";

import { apiTokenUsageLabel } from "./labels";

// 14/12/2026 12:00 em São Paulo.
const NOW = new Date("2026-12-14T15:00:00Z");

describe("apiTokenUsageLabel", () => {
  it("token criado hoje e nunca usado", () => {
    expect(apiTokenUsageLabel({ createdAt: NOW, lastUsedAt: null }, NOW)).toBe(
      "Criado hoje · nunca usado",
    );
  });

  it("usa ontem e a data curta", () => {
    expect(
      apiTokenUsageLabel(
        {
          createdAt: new Date("2026-12-10T15:00:00Z"),
          lastUsedAt: new Date("2026-12-13T15:00:00Z"),
        },
        NOW,
      ),
    ).toBe("Criado em 10 de dez · usado ontem");
  });

  it("conta o dia no fuso de São Paulo", () => {
    // 15/12 01:00 UTC ainda é 14/12 em São Paulo.
    expect(
      apiTokenUsageLabel(
        {
          createdAt: new Date("2025-03-02T15:00:00Z"),
          lastUsedAt: new Date("2026-12-15T01:00:00Z"),
        },
        NOW,
      ),
    ).toBe("Criado em 2 de mar de 2025 · usado hoje");
  });
});
