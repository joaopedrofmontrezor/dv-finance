"use client";

import { TriangleAlert, X } from "lucide-react";

import { CopyField } from "@/components/copy-field";
import { Button } from "@/components/ui/button";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";

/**
 * Token recém-gerado, exibido uma única vez: campo somente leitura,
 * selecionável, e botão Copiar (`CopyField`). O token nunca vai para o toast.
 */
export function CreatedApiToken({
  token,
  onDone,
}: {
  token: string;
  /** Pede para fechar; quem chama confirma antes de descartar o token. */
  onDone: () => void;
}) {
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

        <CopyField
          label="Token"
          value={token}
          copyLabel="Copiar token"
          copiedMessage="Token copiado."
          copyFailedHint="Toque e segure no campo do token e escolha Copiar."
          buttonVariant="default"
        />
      </div>
    </div>
  );
}
