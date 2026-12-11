"use client";

import {
  createContext,
  Suspense,
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";

import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import type { CategoryOptionsByType } from "@/features/categories/queries";

import type { TransactionListItem } from "../queries";
import { TransactionForm } from "./transaction-form";
import { useVisualViewport } from "./use-visual-viewport";

type DrawerApi = {
  openCreate: () => void;
  openEdit: (transaction: TransactionListItem) => void;
};

const DrawerContext = createContext<DrawerApi | null>(null);

/** Abre o drawer de lançamento (novo ou edição) de qualquer tela autenticada. */
export function useTransactionDrawer(): DrawerApi {
  const api = use(DrawerContext);
  if (!api) {
    throw new Error(
      "useTransactionDrawer precisa estar dentro de <TransactionDrawerProvider>.",
    );
  }
  return api;
}

/** Espaço livre acima do drawer, para ele não encostar no topo da tela. */
const TOP_GAP_PX = 16;

/**
 * Um só drawer de lançamento para o app: o **+** da barra inferior abre em
 * modo novo; tocar num lançamento abre em modo edição.
 */
export function TransactionDrawerProvider({
  categories,
  children,
}: {
  /** Categorias ativas do usuário. Não aguardar no layout: só o drawer aberto lê. */
  categories: Promise<CategoryOptionsByType>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [transaction, setTransaction] = useState<TransactionListItem>();
  // Remonta o formulário a cada abertura, com os campos zerados.
  const [formKey, setFormKey] = useState(0);
  const amountInputRef = useRef<HTMLInputElement>(null);
  const viewport = useVisualViewport();

  const openCreate = useCallback(() => {
    setTransaction(undefined);
    setFormKey((key) => key + 1);
    setOpen(true);
  }, []);

  const openEdit = useCallback((next: TransactionListItem) => {
    setTransaction(next);
    setFormKey((key) => key + 1);
    setOpen(true);
  }, []);

  const api = useMemo(() => ({ openCreate, openEdit }), [openCreate, openEdit]);

  // Com o teclado aberto, o drawer sobe junto e encolhe para caber na área
  // visível: o cabeçalho (com o Salvar) nunca fica escondido.
  const viewportStyle: React.CSSProperties | undefined =
    viewport && viewport.keyboardInset > 0
      ? {
          bottom: viewport.keyboardInset,
          maxHeight: viewport.height - TOP_GAP_PX,
          paddingBottom: 0,
        }
      : undefined;

  return (
    <DrawerContext value={api}>
      {children}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={viewportStyle}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // Novo lançamento: foco no valor. Na edição, nada de teclado.
            if (!transaction) amountInputRef.current?.focus();
          }}
          className="mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
        >
          <Suspense fallback={<FormFallback />}>
            <DrawerForm
              key={formKey}
              categories={categories}
              transaction={transaction}
              amountInputRef={amountInputRef}
              onDone={() => setOpen(false)}
            />
          </Suspense>
        </SheetContent>
      </Sheet>
    </DrawerContext>
  );
}

function DrawerForm({
  categories,
  ...props
}: {
  categories: Promise<CategoryOptionsByType>;
} & Omit<React.ComponentProps<typeof TransactionForm>, "categories">) {
  return <TransactionForm categories={use(categories)} {...props} />;
}

function FormFallback() {
  return (
    <div className="p-6">
      <SheetTitle className="sr-only">Lançamento</SheetTitle>
      <p role="status" className="text-sm text-muted-foreground">
        Carregando…
      </p>
    </div>
  );
}
