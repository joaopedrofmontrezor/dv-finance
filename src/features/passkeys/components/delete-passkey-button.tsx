"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

import { deletePasskey } from "../actions";

/** Remover passkey, com confirmação: ela deixa de entrar na hora. */
export function DeletePasskeyButton({
  passkeyId,
  passkeyName,
}: {
  passkeyId: string;
  passkeyName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm(event: React.MouseEvent) {
    // Mantém o diálogo aberto até a resposta do servidor.
    event.preventDefault();

    startTransition(async () => {
      try {
        const result = await deletePasskey(passkeyId);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
        return;
      }

      toast.success("Passkey removida.");
      setOpen(false);
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label={`Remover ${passkeyName}`}
          className="h-11 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          Remover
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remover “{passkeyName}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Ela deixa de entrar no app na hora; a senha continua valendo. No
            iPhone, a passkey ainda aparece em Ajustes → Senhas até você
            apagá-la por lá.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={pending}
            variant="destructive"
          >
            {pending ? "Removendo…" : "Remover"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
