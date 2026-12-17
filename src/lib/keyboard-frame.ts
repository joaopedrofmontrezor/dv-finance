/** Espaço livre acima do drawer, para ele não encostar no topo da tela. */
export const KEYBOARD_FRAME_TOP_GAP_PX = 16;

/**
 * Quanto a área visível precisa ser menor que a layout viewport para contar
 * como teclado aberto. Filtra variações pequenas (barra do Safari, arredondamento).
 */
export const KEYBOARD_MIN_INSET_PX = 100;

export type ViewportMetrics = {
  /** Altura da layout viewport (`document.documentElement.clientHeight`). */
  layoutHeight: number;
  /** `visualViewport.height`. */
  viewportHeight: number;
  /** `visualViewport.offsetTop`: quanto o iOS deslocou a área visível para baixo. */
  offsetTop: number;
};

export type KeyboardFrame = {
  /** Distância do topo da layout viewport (referência do `position: fixed`). */
  top: number;
  height: number;
};

/**
 * Onde o drawer deve ficar com o teclado virtual aberto: preso ao topo da área
 * visível e ocupando toda a altura dela, para o valor ficar no topo e o
 * formulário rolar dentro de uma altura definida. Sem teclado, `null`.
 *
 * Não usa `window.innerHeight`, que no PWA do iOS muda junto com o teclado.
 * Se a janela encolher com o teclado (Android), a área visível bate com a
 * layout viewport e nada precisa ser ajustado.
 */
export function keyboardFrame({
  layoutHeight,
  viewportHeight,
  offsetTop,
}: ViewportMetrics): KeyboardFrame | null {
  // Só a altura conta: o iOS pode deslocar a área visível até o fim da
  // layout viewport (`offsetTop` máximo) e o teclado continua aberto.
  if (layoutHeight - viewportHeight < KEYBOARD_MIN_INSET_PX) return null;

  return {
    top: Math.round(Math.max(0, offsetTop) + KEYBOARD_FRAME_TOP_GAP_PX),
    height: Math.max(0, Math.round(viewportHeight - KEYBOARD_FRAME_TOP_GAP_PX)),
  };
}
