"use client";

import { Loader2, X } from "lucide-react";
import { useId, useState, useTransition } from "react";

import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { authClient } from "@/features/auth/auth-client";
import { NETWORK_ERROR_MESSAGE } from "@/features/auth/errors";

import {
  getPasskeyRegistrationErrorMessage,
  needsFreshSignIn,
} from "../errors";
import { suggestPasskeyName } from "../labels";
import { PASSKEY_NAME_MAX_LENGTH, passkeyNameSchema } from "../schemas";

export type NewPasskeyResult = "created" | "needs-fresh-sign-in";

/**
 * Drawer de cadastro: o nome e o Face ID / Touch ID. Só é montado depois que o
 * drawer abre, então o `navigator` já existe na primeira renderização.
 */
export function NewPasskeyForm({
  onDone,
}: {
  onDone: (result: NewPasskeyResult) => void;
}) {
  const formId = useId();
  const [name, setName] = useState(() =>
    suggestPasskeyName(navigator.userAgent),
  );
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const check = passkeyNameSchema.safeParse(name);
    if (!check.success) {
      setFieldError(check.error.issues[0]?.message);
      return;
    }

    setError(undefined);
    // A cerimônia começa ainda dentro do toque no botão: o Safari só abre o
    // Face ID a partir de um gesto da pessoa.
    startTransition(async () => {
      try {
        const { error: registrationError } =
          await authClient.passkey.addPasskey({
            name: check.data,
            // Face ID / Touch ID do próprio aparelho, não chave de segurança.
            authenticatorAttachment: "platform",
          });

        if (registrationError) {
          if (needsFreshSignIn(registrationError)) {
            onDone("needs-fresh-sign-in");
            return;
          }
          setError(getPasskeyRegistrationErrorMessage(registrationError));
          return;
        }

        onDone("created");
      } catch {
        setError(NETWORK_ERROR_MESSAGE);
      }
    });
  }

  const fieldErrorId = `${formId}-name-error`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b py-2 px-safe">
        <SheetClose asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-ml-2 size-11 rounded-full"
            aria-label="Fechar"
            disabled={pending}
          >
            <X className="size-5" aria-hidden />
          </Button>
        </SheetClose>

        <SheetTitle className="truncate text-base">Nova passkey</SheetTitle>
        <SheetDescription className="sr-only">
          Dê um nome à passkey e confirme com Face ID ou Touch ID.
        </SheetDescription>

        <Button
          type="submit"
          disabled={pending}
          className="-mr-1 h-10 min-w-24 rounded-full px-4"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-label="Cadastrando" />
          ) : (
            "Cadastrar"
          )}
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain pt-4 px-safe pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <Field
          label="Nome"
          htmlFor={`${formId}-name`}
          error={fieldError}
          errorId={fieldErrorId}
        >
          <Input
            id={`${formId}-name`}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setFieldError(undefined);
            }}
            maxLength={PASSKEY_NAME_MAX_LENGTH}
            placeholder="Ex.: iPhone"
            autoComplete="off"
            enterKeyHint="done"
            disabled={pending}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? fieldErrorId : undefined}
            className="h-11"
          />
        </Field>

        {error ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        <p className="text-sm text-muted-foreground">
          Ao tocar em Cadastrar, o aparelho pede o Face ID ou o Touch ID. No
          iPhone, a passkey fica nas Chaves do iCloud e vale também no app
          instalado na tela de início.
        </p>
      </div>
    </form>
  );
}
