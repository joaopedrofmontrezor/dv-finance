import { renderAppIcon } from "@/lib/app-icon";

/** `apple-touch-icon` da tela de início do iPhone. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return renderAppIcon(size.width);
}
