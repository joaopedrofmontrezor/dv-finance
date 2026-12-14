"use client";

import { Check, Copy, TriangleAlert, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

/**
 * Token recém-gerado, exibido uma única vez: campo somente leitura,
 * selecionável, e botão Copiar. Se a área de transferência falhar (PWA do
 * iOS), o texto fica selecionado e o toast explica como copiar à mão. O token
 * nunca vai para o toast.
 */
export function CreatedApiToken({
  token,
  onDone,
}: {
  token: string;
  /** Pede para fechar; quem chama confirma antes de descartar o token. */
  onDone: () => void;
}) {
  const fieldId = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  function selectToken() {
    const field = fieldRef.current;
    if (!field) return;
    field.focus();
    field.setSelectionRange(0, field.value.length);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      toast.success("Token copiado.");
    } catch {
      selectToken();
      toast.error("Não foi possível copiar.", {
        description: "Toque e segure no campo do token e escolha Copiar.",
      });
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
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

        <SheetTitle className="truncate text-base">Token gerado</SheetTitle>
        <SheetDescription className="sr-only">
          Copie o token agora: ele não aparecerá de novo.
        </SheetDescription>

        <Button
          type="button"
          onClick={onDone}
          className="-mr-1 h-10 min-w-20 rounded-full px-4"
        >
          Concluir
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pt-4 px-safe pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="flex gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <span>
            Copie agora: este token <strong>não aparecerá de novo</strong>. Cole
            no Atalho do iPhone, no cabeçalho Authorization, depois de{" "}
            <span className="font-mono">Bearer </span>.
          </span>
        </p>

        <div className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="text-sm leading-none font-medium">
            Token
          </label>
          <Textarea
            id={fieldId}
            ref={fieldRef}
            value={token}
            readOnly
            rows={2}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            onFocus={(event) => event.currentTarget.select()}
            className="resize-none font-mono break-all"
          />
        </div>

        <Button type="button" onClick={copy} className="h-11">
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? "Copiado" : "Copiar token"}
        </Button>
      </div>
    </div>
  );
}
