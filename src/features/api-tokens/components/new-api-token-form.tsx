"use client";

import { Loader2, X } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Field } from "@/features/transactions/components/transaction-form";

import { createApiToken } from "../actions";
import { API_TOKEN_NAME_MAX_LENGTH, apiTokenNameSchema } from "../schemas";

/** Drawer de novo token: só o nome. Gerado, entrega o token para ser exibido. */
export function NewApiTokenForm({
  onCreated,
}: {
  onCreated: (token: string) => void;
}) {
  const formId = useId();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const check = apiTokenNameSchema.safeParse(name);
    if (!check.success) {
      setError(check.error.issues[0]?.message);
      return;
    }

    startTransition(async () => {
      try {
        const result = await createApiToken(check.data);
        if (!result.ok) {
          if (result.fieldError) setError(result.fieldError);
          else toast.error(result.error);
          return;
        }
        onCreated(result.token);
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
      }
    });
  }

  const errorId = `${formId}-name-error`;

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
          >
            <X className="size-5" aria-hidden />
          </Button>
        </SheetClose>

        <SheetTitle className="truncate text-base">Novo token</SheetTitle>
        <SheetDescription className="sr-only">
          Dê um nome ao token para reconhecê-lo na lista.
        </SheetDescription>

        <Button
          type="submit"
          disabled={pending}
          className="-mr-1 h-10 min-w-20 rounded-full px-4"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-label="Gerando" />
          ) : (
            "Gerar"
          )}
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain pt-4 px-safe pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <Field
          label="Nome"
          htmlFor={`${formId}-name`}
          error={error}
          errorId={errorId}
        >
          <Input
            id={`${formId}-name`}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError(undefined);
            }}
            maxLength={API_TOKEN_NAME_MAX_LENGTH}
            placeholder="Ex.: Atalho iPhone"
            autoComplete="off"
            enterKeyHint="done"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="h-11"
          />
        </Field>
        <p className="text-sm text-muted-foreground">
          O token aparece uma única vez, logo depois de gerar. Tenha o Atalho
          aberto para colar.
        </p>
      </div>
    </form>
  );
}
