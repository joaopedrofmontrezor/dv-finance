import { formatRelativeDay } from "@/lib/dates";

const FALLBACK_NAME = "Passkey";

/** Nome exibido na lista. O plugin aceita cadastro sem nome; aqui sempre há um. */
export function passkeyDisplayName(name: string | null): string {
  return name?.trim() || FALLBACK_NAME;
}

/** `"Cadastrada hoje"`, `"Cadastrada ontem"`, `"Cadastrada em 10 de dez"`. */
export function passkeyCreatedLabel(
  createdAt: Date | null,
  now: Date = new Date(),
): string {
  if (!createdAt) return "Cadastrada";
  const label = formatRelativeDay(createdAt, now);
  if (label === "Hoje" || label === "Ontem") {
    return `Cadastrada ${label.toLowerCase()}`;
  }
  return `Cadastrada em ${label}`;
}

/**
 * Nome sugerido no cadastro, pelo aparelho. O iPhone não informa o modelo na
 * passkey (o AAGUID da Apple vem zerado), então o nome sai do user agent. O
 * iPad em modo desktop se apresenta como Mac: a pessoa corrige no campo.
 */
export function suggestPasskeyName(userAgent: string): string {
  if (/iPhone/i.test(userAgent)) return "iPhone";
  if (/iPad/i.test(userAgent)) return "iPad";
  if (/Android/i.test(userAgent)) return "Android";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return "Mac";
  if (/Windows/i.test(userAgent)) return "Windows";
  return FALLBACK_NAME;
}
