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

import { deleteRecurringRule } from "../actions";

/** Excluir regra, com confirmação. Os lançamentos já gerados ficam. */
export function DeleteRecurringRuleButton({
  ruleId,
  disabled,
  onDeleted,
}: {
  ruleId: string;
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
        const result = await deleteRecurringRule(ruleId);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
        return;
      }

      toast.success("Regra excluída.", {
        description: "Os lançamentos já gerados continuam no extrato.",
      });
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
          Excluir regra
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir regra?</AlertDialogTitle>
          <AlertDialogDescription>
            Nenhum lançamento novo será criado por ela. Os lançamentos já
            gerados continuam no extrato e podem ser editados ou excluídos um a
            um. Não dá para desfazer.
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
