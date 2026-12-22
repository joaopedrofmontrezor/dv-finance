import { describe, expect, it } from "vitest";

import { apiTokenBlockedLabel, apiTokenUsageLabel } from "./labels";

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

describe("apiTokenBlockedLabel", () => {
  const ADVICE = "Se não foi você, revogue o token.";

  it("sem bloqueio, sem aviso", () => {
    expect(apiTokenBlockedLabel(null, NOW)).toBeNull();
  });

  it("bloqueio de hoje, com a hora de São Paulo", () => {
    expect(apiTokenBlockedLabel(new Date("2026-12-14T17:32:00Z"), NOW)).toBe(
      `Bloqueado pelo limite hoje às 14:32. ${ADVICE}`,
    );
  });

  it("bloqueio de ontem", () => {
    expect(apiTokenBlockedLabel(new Date("2026-12-13T12:05:00Z"), NOW)).toBe(
      `Bloqueado pelo limite ontem às 09:05. ${ADVICE}`,
    );
  });

  it("aparece até o 6º dia depois do bloqueio e some no 7º", () => {
    // 08/12 23:59 em São Paulo: 6 dias de calendário antes de 14/12.
    expect(apiTokenBlockedLabel(new Date("2026-12-09T02:59:00Z"), NOW)).toBe(
      `Bloqueado pelo limite em 8 de dez às 23:59. ${ADVICE}`,
    );
    // 07/12 23:59 em São Paulo: 7 dias.
    expect(
      apiTokenBlockedLabel(new Date("2026-12-08T02:59:00Z"), NOW),
    ).toBeNull();
  });
});
