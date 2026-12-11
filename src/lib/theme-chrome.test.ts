import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  applyThemeChrome,
  getThemeChromeScript,
  THEME_COLORS,
} from "./theme-chrome";

/** `<head>` mínimo: só o que o `applyThemeChrome` usa. */
class FakeMeta {
  attributes = new Map<string, string>();
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
}

let head: FakeMeta[];

function stubPage({ systemDark }: { systemDark: boolean }) {
  // Uma meta do React (renderizada pelo servidor), que não pode ser alterada.
  const reactMeta = new FakeMeta();
  reactMeta.setAttribute("name", "theme-color");
  reactMeta.setAttribute("content", "#123456");
  head = [reactMeta];

  vi.stubGlobal("document", {
    head: {
      querySelector: (selector: string) => {
        const match = /^meta\[name="(.+)"\]\[data-theme-chrome\]$/.exec(
          selector,
        );
        if (!match) throw new Error(`Seletor inesperado: ${selector}`);
        return (
          head.find(
            (meta) =>
              meta.getAttribute("name") === match[1] &&
              meta.getAttribute("data-theme-chrome") !== null,
          ) ?? null
        );
      },
      prepend: (meta: FakeMeta) => head.unshift(meta),
    },
    createElement: () => new FakeMeta(),
  });
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-color-scheme: dark)" && systemDark,
  }));
}

function ownMeta(name: string) {
  const metas = head.filter(
    (meta) =>
      meta.getAttribute("name") === name &&
      meta.getAttribute("data-theme-chrome") !== null,
  );
  expect(metas).toHaveLength(1);
  return metas[0].getAttribute("content");
}

function chrome() {
  return {
    themeColor: ownMeta("theme-color"),
    statusBar: ownMeta("apple-mobile-web-app-status-bar-style"),
  };
}

const DARK = { themeColor: THEME_COLORS.dark, statusBar: "black" };
const LIGHT = { themeColor: THEME_COLORS.light, statusBar: "default" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("applyThemeChrome", () => {
  it("tema escuro escolhido num sistema claro: tudo escuro", () => {
    stubPage({ systemDark: false });
    applyThemeChrome(THEME_COLORS, "dark");

    expect(chrome()).toEqual(DARK);
  });

  it("tema claro escolhido num sistema escuro: tudo claro", () => {
    stubPage({ systemDark: true });
    applyThemeChrome(THEME_COLORS, "light");

    expect(chrome()).toEqual(LIGHT);
  });

  it.each([
    ["system", true, DARK],
    ["system", false, LIGHT],
    [null, true, DARK],
    [undefined, false, LIGHT],
    ["valor-estranho", true, DARK],
  ])(
    "tema %s (sistema escuro: %s) segue o sistema",
    (theme, systemDark, expected) => {
      stubPage({ systemDark });
      applyThemeChrome(THEME_COLORS, theme);

      expect(chrome()).toEqual(expected);
    },
  );

  it("cria as metas no início do <head> e reaproveita nas trocas", () => {
    stubPage({ systemDark: false });
    applyThemeChrome(THEME_COLORS, "dark");
    applyThemeChrome(THEME_COLORS, "light");
    applyThemeChrome(THEME_COLORS, "dark");

    expect(head).toHaveLength(3);
    expect(head[1].getAttribute("name")).toBe("theme-color");
    expect(chrome()).toEqual(DARK);
  });

  it("não mexe nas metas do React", () => {
    stubPage({ systemDark: false });
    const reactMeta = head[0];
    applyThemeChrome(THEME_COLORS, "dark");

    expect(reactMeta.getAttribute("content")).toBe("#123456");
  });
});

describe("getThemeChromeScript", () => {
  let storage: Map<string, string>;

  beforeEach(() => {
    storage = new Map();
    stubPage({ systemDark: false });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
    });
  });

  it("é autocontido e aplica o tema salvo pelo next-themes", () => {
    storage.set("theme", "dark");
    new Function(getThemeChromeScript())();

    expect(chrome()).toEqual(DARK);
  });

  it("sem tema salvo, segue o sistema", () => {
    new Function(getThemeChromeScript())();

    expect(chrome()).toEqual(LIGHT);
  });

  it("com o localStorage bloqueado, ainda cria as metas (tema do sistema)", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
    });

    expect(() => new Function(getThemeChromeScript())()).not.toThrow();
    expect(chrome()).toEqual(LIGHT);
  });
});
