import { z } from "zod";

export const PASSKEY_NAME_MAX_LENGTH = 50;

/** Nome da passkey (ex.: "iPhone"). Valida no cliente antes do cadastro. */
export const passkeyNameSchema = z
  .string({ error: "Informe um nome." })
  .trim()
  .min(1, { error: "Informe um nome." })
  .max(PASSKEY_NAME_MAX_LENGTH, {
    error: `O nome pode ter no máximo ${PASSKEY_NAME_MAX_LENGTH} caracteres.`,
  });

/** Id gerado pelo Better Auth (texto, não uuid). */
export const passkeyIdSchema = z
  .string({ error: "Passkey inválida." })
  .min(1, { error: "Passkey inválida." })
  .max(255, { error: "Passkey inválida." });
