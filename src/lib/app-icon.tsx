import { ImageResponse } from "next/og";

/** Cor provisória da marca, usada no ícone do app. */
export const BRAND_COLOR = "#047857";

/** Tamanhos gerados por `src/app/icon.tsx` para o manifest. */
export const MANIFEST_ICON_SIZES = [192, 512] as const;

/** Endereço de cada ícone gerado por `src/app/icon.tsx`. */
export function manifestIconUrl(size: (typeof MANIFEST_ICON_SIZES)[number]) {
  return `/icon/${size}`;
}

/**
 * Ícone provisório: "DV" branco sobre a cor da marca, de ponta a ponta.
 * O texto fica dentro da zona segura central (80%), então a mesma imagem
 * serve como ícone `maskable`. Para trocar, substitua `src/app/icon.tsx` e
 * `src/app/apple-icon.tsx` por PNGs (veja a convenção de ícones do Next).
 */
export function renderAppIcon(size: number): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND_COLOR,
        color: "#ffffff",
        fontSize: Math.round(size * 0.4),
        letterSpacing: "-0.04em",
      }}
    >
      DV
    </div>,
    { width: size, height: size },
  );
}
