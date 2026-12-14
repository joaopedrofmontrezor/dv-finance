import { describe, expect, it } from "vitest";

import { isCronAuthorized } from "./cron-auth";

describe("isCronAuthorized", () => {
  it("aceita o Bearer com o segredo certo", () => {
    expect(isCronAuthorized("Bearer s3gredo", "s3gredo")).toBe(true);
  });

  it("recusa segredo errado, sem Bearer ou sem cabeçalho", () => {
    expect(isCronAuthorized("Bearer outro", "s3gredo")).toBe(false);
    expect(isCronAuthorized("s3gredo", "s3gredo")).toBe(false);
    expect(isCronAuthorized(null, "s3gredo")).toBe(false);
  });

  it("sem CRON_SECRET configurado, recusa tudo", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("Bearer undefined", undefined)).toBe(false);
  });
});
