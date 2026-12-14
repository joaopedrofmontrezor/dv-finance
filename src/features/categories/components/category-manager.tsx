"use client";

import { ArchiveRestore, ChevronRight, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { keyboardFrame } from "@/features/transactions/components/keyboard-frame";
import { useVisualViewport } from "@/features/transactions/components/use-visual-viewport";
import type { CategoryType } from "@/lib/db/schema/categories";
import { cn } from "@/lib/utils";

import { categoriesHref } from "../params";
import type { ManagedCategory } from "../queries";
import { unarchive } from "./archive-actions";
import { CategoryForm } from "./category-form";
import { CategoryIcon } from "./category-icon";

const TYPE_OPTIONS = [
  { value: "expense", label: "Saídas", activeClassName: "text-expense" },
  { value: "income", label: "Entradas", activeClassName: "text-income" },
] as const;

/**
 * Tela de categorias: abas Saídas/Entradas (tipo na URL), ativas e
 * arquivadas. Tocar numa categoria abre a edição; **Nova categoria** abre o
 * mesmo drawer vazio.
 */
export function CategoryManager({
  type,
  active,
  archived,
}: {
  type: CategoryType;
  active: ManagedCategory[];
  archived: ManagedCategory[];
}) {
  const router = useRouter();
  const [switching, startSwitch] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedCategory>();
  // Remonta o formulário a cada abertura, com os campos do zero.
  const [formKey, setFormKey] = useState(0);
  const [restoring, setRestoring] = useState<string | null>(null);
  const viewport = useVisualViewport();

  function openForm(category?: ManagedCategory) {
    setEditing(category);
    setFormKey((key) => key + 1);
    setOpen(true);
  }

  function showType(next: CategoryType) {
    startSwitch(() => {
      router.replace(categoriesHref(next), { scroll: false });
    });
  }

  async function handleUnarchive(id: string) {
    setRestoring(id);
    await unarchive(id);
    setRestoring(null);
  }

  // Igual ao drawer de lançamento: com o teclado aberto, o drawer fica preso
  // ao topo da área visível, e o cabeçalho com o Salvar nunca some.
  const frame = viewport ? keyboardFrame(viewport) : null;
  const viewportStyle: React.CSSProperties | undefined = frame
    ? {
        top: frame.top,
        bottom: "auto",
        height: frame.height,
        maxHeight: frame.height,
      }
    : undefined;

  const typeName = type === "expense" ? "saída" : "entrada";

  return (
    <div className="flex flex-col gap-5">
      <SegmentedControl
        label="Tipo das categorias"
        options={TYPE_OPTIONS}
        value={type}
        onChange={showType}
      />

      <div
        aria-busy={switching}
        className={cn(
          "flex flex-col gap-5 transition-opacity",
          switching && "opacity-60",
        )}
      >
        <Button
          type="button"
          variant="outline"
          onClick={() => openForm()}
          className="h-11"
        >
          <Plus aria-hidden />
          Nova categoria
        </Button>

        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma categoria de {typeName} ativa.
          </p>
        ) : (
          <ul aria-label="Categorias ativas" className="-mx-2 flex flex-col">
            {active.map((category) => (
              <li key={category.id}>
                <CategoryRow
                  category={category}
                  onOpen={() => openForm(category)}
                />
              </li>
            ))}
          </ul>
        )}

        {archived.length > 0 ? (
          <section
            aria-labelledby="archived-heading"
            className="flex flex-col gap-2"
          >
            <div className="flex flex-col gap-0.5">
              <h3 id="archived-heading" className="text-sm font-medium">
                Arquivadas
              </h3>
              <p className="text-xs text-muted-foreground">
                Não aparecem no cadastro de lançamentos, mas continuam nos
                lançamentos antigos.
              </p>
            </div>
            <ul
              aria-label="Categorias arquivadas"
              className="-mx-2 flex flex-col"
            >
              {archived.map((category) => (
                <li key={category.id} className="flex items-center gap-1">
                  <CategoryRow
                    category={category}
                    onOpen={() => openForm(category)}
                    muted
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={restoring !== null}
                    onClick={() => handleUnarchive(category.id)}
                    aria-label={`Desarquivar ${category.name}`}
                    className="h-11 shrink-0 px-3"
                  >
                    <ArchiveRestore aria-hidden />
                    Desarquivar
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={viewportStyle}
          // Sem foco automático: o teclado só abre quando o usuário toca no nome.
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
        >
          <CategoryForm
            key={formKey}
            category={editing}
            defaultType={type}
            onDone={(savedType) => {
              setOpen(false);
              // Categoria nova do outro tipo: mostra a aba onde ela está.
              if (savedType !== type) showType(savedType);
            }}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function CategoryRow({
  category,
  onOpen,
  muted,
}: {
  category: ManagedCategory;
  onOpen: () => void;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Editar ${category.name}`}
      className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <CategoryIcon
        icon={category.icon}
        color={category.color}
        className={cn(muted && "opacity-60")}
      />
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          muted && "text-muted-foreground",
        )}
      >
        {category.name}
      </span>
      {muted ? null : (
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      )}
    </button>
  );
}
