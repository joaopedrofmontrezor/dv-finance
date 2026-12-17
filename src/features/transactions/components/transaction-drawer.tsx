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
import { keyboardFrame } from "@/lib/keyboard-frame";
import { useVisualViewport } from "@/lib/use-visual-viewport";

import type { TransactionListItem } from "../queries";
import type { SimilarPrompt } from "../similar";
import { ApplyToSimilarDialog } from "./apply-to-similar-dialog";
import { TransactionForm } from "./transaction-form";

type DrawerApi = {
  openCreate: () => void;
  openEdit: (transaction: TransactionListItem) => void;
  /** Pergunta "Aplicar a outros N lançamentos de…?" depois de categorizar. */
  askApplyToSimilar: (prompt: SimilarPrompt) => void;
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

/**
 * Um só drawer de lançamento para o app: o **+** da barra inferior abre em
 * modo novo; tocar num lançamento abre em modo edição. Também guarda o
 * diálogo "Aplicar a outros N…", usado pelo drawer e pela lista "A
 * categorizar".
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
  const [similarPrompt, setSimilarPrompt] = useState<SimilarPrompt | null>(
    null,
  );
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

  const api = useMemo(
    () => ({ openCreate, openEdit, askApplyToSimilar: setSimilarPrompt }),
    [openCreate, openEdit],
  );

  // Com o teclado aberto, o drawer fica preso ao topo da área visível e ocupa
  // toda a altura dela: o valor aparece no topo, o cabeçalho (com o Salvar)
  // nunca some e o formulário rola dentro de uma altura definida.
  const frame = viewport ? keyboardFrame(viewport) : null;
  const viewportStyle: React.CSSProperties | undefined = frame
    ? {
        top: frame.top,
        bottom: "auto",
        height: frame.height,
        maxHeight: frame.height,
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
            // O foco tem de ser síncrono (senão o iOS não abre o teclado), mas
            // o sheet ainda está fora da tela, no começo da animação: sem o
            // `preventScroll`, o iOS desloca a tela atrás do campo.
            if (!transaction) {
              amountInputRef.current?.focus({ preventScroll: true });
            }
          }}
          className="mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
        >
          <Suspense fallback={<FormFallback />}>
            <DrawerForm
              key={formKey}
              categories={categories}
              transaction={transaction}
              amountInputRef={amountInputRef}
              onDone={(similar) => {
                setOpen(false);
                if (similar) setSimilarPrompt(similar);
              }}
            />
          </Suspense>
        </SheetContent>
      </Sheet>

      <ApplyToSimilarDialog
        prompt={similarPrompt}
        onClose={() => setSimilarPrompt(null)}
      />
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
