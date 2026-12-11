import { MANIFEST_ICON_SIZES, renderAppIcon } from "@/lib/app-icon";

/** Ícones do manifest (`src/app/manifest.ts`), servidos em `/icon/<tamanho>`. */
export function generateImageMetadata() {
  return MANIFEST_ICON_SIZES.map((size) => ({
    id: String(size),
    size: { width: size, height: size },
    contentType: "image/png",
  }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  return renderAppIcon(Number(await id));
}
