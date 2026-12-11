import type { MetadataRoute } from "next";

import { MANIFEST_ICON_SIZES, manifestIconUrl } from "@/lib/app-icon";
import { THEME_COLORS } from "@/lib/theme-chrome";

/** Web App Manifest, servido em `/manifest.webmanifest`. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DV Finance",
    short_name: "DV Finance",
    description:
      "Suas finanças pessoais, com registro automático das compras via Apple Pay.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME_COLORS.light,
    theme_color: THEME_COLORS.light,
    icons: MANIFEST_ICON_SIZES.flatMap((size) => [
      {
        src: manifestIconUrl(size),
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose: "any" as const,
      },
      // O ícone já é de ponta a ponta, com o texto na zona segura.
      {
        src: manifestIconUrl(size),
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose: "maskable" as const,
      },
    ]),
  };
}
