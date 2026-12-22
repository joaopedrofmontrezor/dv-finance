"use client";

import { X } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { dismissShortcutAlert } from "../actions";

/** X do aviso de Atalho parado: some por 7 dias (#81). */
export function DismissShortcutAlertButton() {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      try {
        await dismissShortcutAlert();
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
      }
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={handleClick}
      disabled={pending}
      aria-label="Dispensar aviso por 7 dias"
      className="mx-1 size-11 shrink-0 text-muted-foreground"
    >
      <X aria-hidden />
    </Button>
  );
}
