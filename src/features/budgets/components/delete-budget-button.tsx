"use client";

import { Trash2 } from "lucide-react";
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

import { deleteBudget } from "../actions";

/** Excluir meta, com confirmação. Os lançamentos não mudam. */
export function DeleteBudgetButton({
  budgetId,
  categoryName,
  disabled,
  onDeleted,
}: {
  budgetId: string;
  categoryName: string;
  disabled?: boolean;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm(event: React.MouseEvent) {
    // Mantém o diálogo aberto até a resposta do servidor.
    event.preventDefault();

    startTransition(async () => {
      try {
        const result = await deleteBudget(budgetId);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
        return;
      }

      toast.success("Meta excluída.");
      setOpen(false);
      onDeleted();
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          disabled={disabled}
          className="h-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 aria-hidden />
          Excluir meta
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir meta?</AlertDialogTitle>
          <AlertDialogDescription>
            A meta de {categoryName} deixa de ser acompanhada. Os lançamentos
            continuam no extrato.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={pending}
            variant="destructive"
          >
            {pending ? "Excluindo…" : "Excluir"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
