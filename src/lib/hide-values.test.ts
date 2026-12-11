import { describe, expect, it } from "vitest";

import {
  HIDE_VALUES_COOKIE,
  parseHideValues,
  readHideValuesFromCookies,
  serializeHideValuesCookie,
} from "@/lib/hide-values";

describe("parseHideValues", () => {
  it.each([
    ["1", true],
    ["0", false],
    ["", false],
    ["true", false],
    [undefined, false],
  ])("%j → %s", (value, expected) => {
    expect(parseHideValues(value)).toBe(expected);
  });
});

describe("readHideValuesFromCookies", () => {
  it("encontra o cookie entre outros", () => {
    expect(
      readHideValuesFromCookies(`a=1; ${HIDE_VALUES_COOKIE}=1; b=x=y`),
    ).toBe(true);
    expect(readHideValuesFromCookies(`${HIDE_VALUES_COOKIE}=0; a=1`)).toBe(
      false,
    );
  });

  it("sem o cookie, mostra os valores", () => {
    expect(readHideValuesFromCookies("")).toBe(false);
    expect(readHideValuesFromCookies("a=1; b=2")).toBe(false);
  });

  it("não confunde com cookie de nome parecido", () => {
    expect(readHideValuesFromCookies(`x-${HIDE_VALUES_COOKIE}=1`)).toBe(false);
  });
});

describe("serializeHideValuesCookie", () => {
  it("volta a ser lido igual (ida e volta)", () => {
    for (const hidden of [true, false]) {
      const [pair] = serializeHideValuesCookie(hidden).split(";");
      expect(readHideValuesFromCookies(pair)).toBe(hidden);
    }
  });

  it("vale para o site inteiro e dura um ano", () => {
    const cookie = serializeHideValuesCookie(true);
    expect(cookie).toContain("Path=/");
    expect(cookie).toContain(`Max-Age=${60 * 60 * 24 * 365}`);
    expect(cookie).toContain("SameSite=Lax");
  });
});
