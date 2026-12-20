/**
 * Identificador que o Next põe nos erros vindos do servidor (`error.digest`),
 * o mesmo que aparece no log. É a única informação do erro que as telas de
 * erro mostram: a mensagem pode trazer dados.
 *
 * Fora do `errors.ts` de propósito: aquele importa o `drizzle-orm`, e este
 * arquivo vai para o bundle do cliente.
 */
export function getErrorDigest(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return undefined;
  }
  const { digest } = error;
  return typeof digest === "string" && digest.trim() !== ""
    ? digest.trim()
    : undefined;
}
