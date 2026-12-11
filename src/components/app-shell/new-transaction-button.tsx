"use client";

import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** Botão **+** da barra inferior. O formulário de lançamento entra na #9. */
export function NewTransactionButton() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label="Novo lançamento"
          className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-[transform,background-color] outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95"
        >
          <Plus className="size-6" strokeWidth={2.5} aria-hidden />
        </button>
      </SheetTrigger>

      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto w-full max-w-md gap-0 rounded-t-2xl pb-[max(1.5rem,env(safe-area-inset-bottom))] md:border-x"
      >
        <SheetHeader className="flex-row items-start justify-between gap-4 pt-5 px-safe">
          <div className="flex flex-col gap-1.5">
            <SheetTitle className="text-lg">Novo lançamento</SheetTitle>
            <SheetDescription>
              Em breve você vai registrar entradas e saídas por aqui.
            </SheetDescription>
          </div>

          <SheetClose asChild>
            <Button
              variant="ghost"
              size="icon"
              className="-mt-2 -mr-2 size-11 rounded-full"
              aria-label="Fechar"
            >
              <X className="size-5" aria-hidden />
            </Button>
          </SheetClose>
        </SheetHeader>
      </SheetContent>
    </Sheet>
  );
}
