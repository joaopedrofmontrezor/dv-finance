"use client";

import { LoaderCircle, ScanFace } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/features/auth/auth-client";
import {
  getSignInErrorMessage,
  NETWORK_ERROR_MESSAGE,
} from "@/features/auth/errors";
import { signInSchema } from "@/features/auth/schemas";
import { getPasskeySignInErrorMessage } from "@/features/passkeys/errors";
import { usePasskeySupport } from "@/features/passkeys/use-passkey-support";

type LoginFormProps = {
  /** Caminho interno já validado por `getSafeRedirectPath`. */
  redirectTo: string;
  /** Se a passkey funciona neste endereço (Production e local; não nas previews). */
  passkeyEnabled: boolean;
};

export function LoginForm({ redirectTo, passkeyEnabled }: LoginFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  /** Qual botão está esperando, para mostrar o carregando só nele. */
  const [method, setMethod] = useState<"password" | "passkey">("password");
  const passkeySupported = usePasskeySupport();
  const showPasskey = passkeyEnabled && passkeySupported;

  function enter() {
    router.replace(redirectTo);
    router.refresh();
  }

  function handlePasskey() {
    if (isPending) return;
    setError(null);
    setMethod("passkey");
    // A cerimônia começa ainda dentro do toque: o Safari só abre o Face ID a
    // partir de um gesto da pessoa.
    startTransition(async () => {
      try {
        const { error: signInError } = await authClient.signIn.passkey();
        if (signInError) {
          setError(getPasskeySignInErrorMessage(signInError));
          return;
        }
        enter();
      } catch {
        setError(NETWORK_ERROR_MESSAGE);
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    const parsed = signInSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Confira os dados.");
      return;
    }

    setError(null);
    setMethod("password");
    startTransition(async () => {
      try {
        const { error: signInError } = await authClient.signIn.email({
          ...parsed.data,
          rememberMe: true,
        });

        if (signInError) {
          setError(getSignInErrorMessage(signInError));
          return;
        }

        enter();
      } catch {
        setError(NETWORK_ERROR_MESSAGE);
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            disabled={isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Senha</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            disabled={isPending}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
          />
        </div>

        {error ? (
          <p
            id="login-error"
            role="alert"
            className="text-sm font-medium text-destructive"
          >
            {error}
          </p>
        ) : null}

        <Button type="submit" size="lg" disabled={isPending}>
          {isPending && method === "password" ? (
            <>
              <LoaderCircle className="animate-spin" aria-hidden />
              Entrando…
            </>
          ) : (
            "Entrar"
          )}
        </Button>
      </form>

      {showPasskey ? (
        <>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" aria-hidden />
            ou
            <span className="h-px flex-1 bg-border" aria-hidden />
          </div>

          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={handlePasskey}
            disabled={isPending}
          >
            {isPending && method === "passkey" ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden />
                Entrando…
              </>
            ) : (
              <>
                <ScanFace aria-hidden />
                Entrar com Face ID
              </>
            )}
          </Button>
        </>
      ) : null}
    </div>
  );
}
