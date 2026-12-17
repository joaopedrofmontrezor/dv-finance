import { z } from "zod";

// Limites padrão do Better Auth (`minPasswordLength` / `maxPasswordLength`).
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Informe um e-mail válido." }));

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Informe a senha." }),
});

export type SignInInput = z.infer<typeof signInSchema>;

const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, {
    error: `A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`,
  })
  .max(PASSWORD_MAX_LENGTH, {
    error: `A senha pode ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
  });

/** `pnpm user:create` (scripts/create-user.ts). */
export const createUserSchema = z.object({
  name: z.string().trim().min(1, { error: "Informe o nome." }),
  email: emailSchema,
  password: passwordSchema,
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

/** `pnpm user:password` (scripts/change-password.ts). */
export const changePasswordSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
