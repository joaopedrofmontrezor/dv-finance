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
} from "@/components/ui/alert-dialog";

import { applyCategoryToSimilar } from "../actions";
import {
  appliedToSimilarMessage,
  applyToSimilarQuestion,
  type SimilarPrompt,
} from "../similar";

/**
 * "Aplicar a outros N lançamentos de <estabelecimento>?" depois de
 * categorizar (lista "A categorizar" ou drawer de edição). Só os lançamentos
 * ainda sem categoria mudam.
 */
export function ApplyToSimilarDialog({
  prompt,
  onClose,
}: {
  /** `null` = fechado. */
  prompt: SimilarPrompt | null;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  // A última pergunta continua na tela durante a animação de fechar.
  const [shown, setShown] = useState(prompt);
  if (prompt && prompt !== shown) setShown(prompt);

  function handleConfirm(event: React.MouseEvent) {
    // Mantém o diálogo aberto até a resposta do servidor.
    event.preventDefault();
    if (!prompt) return;

    startTransition(async () => {
      try {
        const result = await applyCategoryToSimilar(prompt.transactionId);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(
          result.count === 0
            ? "Nenhum outro lançamento sem categoria."
            : appliedToSimilarMessage(result.count, result.categoryName),
        );
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
        return;
      }
      onClose();
    });
  }

  return (
    <AlertDialog
      open={prompt !== null}
      onOpenChange={(open) => !open && !pending && onClose()}
    >
      <AlertDialogContent>
        {shown && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {applyToSimilarQuestion(shown.count, shown.merchantLabel)}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {shown.count === 1
                  ? "Ele está sem categoria e vai"
                  : "Eles estão sem categoria e vão"}{" "}
                para <strong>{shown.categoryName}</strong>. Lançamentos que já
                têm categoria não mudam.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>
                Agora não
              </AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirm} disabled={pending}>
                {pending ? "Aplicando…" : "Aplicar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
