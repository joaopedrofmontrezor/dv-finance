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

import { revokeApiToken } from "../actions";

/** Revogar token, com confirmação: ele para de funcionar na hora. */
export function RevokeApiTokenButton({
  tokenId,
  tokenName,
}: {
  tokenId: string;
  tokenName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm(event: React.MouseEvent) {
    // Mantém o diálogo aberto até a resposta do servidor.
    event.preventDefault();

    startTransition(async () => {
      try {
        const result = await revokeApiToken(tokenId);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
        return;
      }

      toast.success("Token revogado.");
      setOpen(false);
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          aria-label={`Revogar ${tokenName}`}
          className="h-11 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          Revogar
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revogar “{tokenName}”?</AlertDialogTitle>
          <AlertDialogDescription>
            O token para de funcionar na hora, e o Atalho que usa ele deixa de
            registrar compras até receber um token novo. Não dá para desfazer.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={pending}
            variant="destructive"
          >
            {pending ? "Revogando…" : "Revogar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
