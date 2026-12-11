import { describe, expect, it } from "vitest";

import {
  KEYBOARD_FRAME_TOP_GAP_PX,
  KEYBOARD_MIN_INSET_PX,
  keyboardFrame,
} from "./keyboard-frame";

describe("keyboardFrame", () => {
  it("sem teclado (área visível = layout viewport) não ajusta nada", () => {
    expect(
      keyboardFrame({ layoutHeight: 844, viewportHeight: 844, offsetTop: 0 }),
    ).toBeNull();
  });

  it("ignora diferenças pequenas de altura", () => {
    expect(
      keyboardFrame({
        layoutHeight: 844,
        viewportHeight: 844 - (KEYBOARD_MIN_INSET_PX - 1),
        offsetTop: 0,
      }),
    ).toBeNull();
  });

  it("com teclado aberto, ocupa toda a área visível a partir do topo", () => {
    expect(
      keyboardFrame({ layoutHeight: 844, viewportHeight: 508, offsetTop: 0 }),
    ).toEqual({
      top: KEYBOARD_FRAME_TOP_GAP_PX,
      height: 508 - KEYBOARD_FRAME_TOP_GAP_PX,
    });
  });

  it("acompanha o deslocamento que o iOS faz na área visível", () => {
    expect(
      keyboardFrame({
        layoutHeight: 844,
        viewportHeight: 508,
        offsetTop: 200.4,
      }),
    ).toEqual({
      top: 200 + KEYBOARD_FRAME_TOP_GAP_PX,
      height: 508 - KEYBOARD_FRAME_TOP_GAP_PX,
    });
  });

  it("área visível deslocada até o fim ainda conta como teclado aberto", () => {
    expect(
      keyboardFrame({ layoutHeight: 844, viewportHeight: 508, offsetTop: 336 }),
    ).toEqual({
      top: 336 + KEYBOARD_FRAME_TOP_GAP_PX,
      height: 508 - KEYBOARD_FRAME_TOP_GAP_PX,
    });
  });

  it("janela que encolhe com o teclado (Android) não precisa de ajuste", () => {
    expect(
      keyboardFrame({ layoutHeight: 500, viewportHeight: 500, offsetTop: 0 }),
    ).toBeNull();
  });

  it("arredonda valores fracionários da visualViewport", () => {
    expect(
      keyboardFrame({
        layoutHeight: 844,
        viewportHeight: 507.6,
        offsetTop: 0.3,
      }),
    ).toEqual({ top: KEYBOARD_FRAME_TOP_GAP_PX, height: 492 });
  });
});
