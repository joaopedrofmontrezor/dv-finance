import { describe, expect, it } from "vitest";

import {
  passkeyCreatedLabel,
  passkeyDisplayName,
  suggestPasskeyName,
} from "./labels";

describe("passkeyDisplayName", () => {
  it("usa o nome cadastrado", () => {
    expect(passkeyDisplayName("iPhone do trabalho")).toBe("iPhone do trabalho");
  });

  it("sem nome, mostra “Passkey”", () => {
    expect(passkeyDisplayName(null)).toBe("Passkey");
    expect(passkeyDisplayName("  ")).toBe("Passkey");
  });
});

describe("passkeyCreatedLabel", () => {
  // 22/12/2026 10:00 em São Paulo.
  const now = new Date("2026-12-22T13:00:00Z");

  it("hoje e ontem pelo dia de São Paulo", () => {
    expect(passkeyCreatedLabel(new Date("2026-12-22T03:30:00Z"), now)).toBe(
      "Cadastrada hoje",
    );
    // 23:30 do dia 21 em São Paulo, já dia 22 em UTC.
    expect(passkeyCreatedLabel(new Date("2026-12-22T02:30:00Z"), now)).toBe(
      "Cadastrada ontem",
    );
  });

  it("outros dias, com a data", () => {
    expect(passkeyCreatedLabel(new Date("2026-12-10T15:00:00Z"), now)).toBe(
      "Cadastrada em 10 de dez",
    );
    expect(passkeyCreatedLabel(new Date("2025-03-05T15:00:00Z"), now)).toBe(
      "Cadastrada em 5 de mar de 2025",
    );
  });

  it("sem data, só “Cadastrada”", () => {
    expect(passkeyCreatedLabel(null, now)).toBe("Cadastrada");
  });
});

describe("suggestPasskeyName", () => {
  it.each([
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
      "iPhone",
    ],
    [
      "Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
      "iPad",
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
      "Mac",
    ],
    [
      "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      "Android",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Windows",
    ],
    ["", "Passkey"],
  ])("%s → %s", (userAgent, expected) => {
    expect(suggestPasskeyName(userAgent)).toBe(expected);
  });
});
