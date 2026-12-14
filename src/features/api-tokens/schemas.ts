import { z } from "zod";

export const API_TOKEN_NAME_MAX_LENGTH = 50;

/** Nome do token (ex.: "Atalho iPhone"). Valida no cliente e de novo na action. */
export const apiTokenNameSchema = z
  .string({ error: "Informe um nome." })
  .trim()
  .min(1, { error: "Informe um nome." })
  .max(API_TOKEN_NAME_MAX_LENGTH, {
    error: `O nome pode ter no máximo ${API_TOKEN_NAME_MAX_LENGTH} caracteres.`,
  });

export const apiTokenIdSchema = z.uuid({ error: "Token inválido." });
