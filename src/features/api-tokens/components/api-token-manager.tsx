"use client";

import { KeyRound, Plus, TriangleAlert } from "lucide-react";
import { useState } from "react";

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
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { keyboardFrame } from "@/lib/keyboard-frame";
import { useVisualViewport } from "@/lib/use-visual-viewport";

import { CreatedApiToken } from "./created-api-token";
import { NewApiTokenForm } from "./new-api-token-form";
import { RevokeApiTokenButton } from "./revoke-api-token-button";

/** Token como a lista mostra: nunca o token em si nem o hash. */
export type ApiTokenListItem = {
  id: string;
  name: string;
  prefix: string;
  /** Ex.: "Criado hoje · nunca usado". */
  usage: string;
  /** Aviso de bloqueio pelo rate limit nos últimos 7 dias, ou `null` (#85). */
  blocked: string | null;
};

/**
 * Ajustes → Tokens de API: lista dos tokens ativos, com Revogar, e o drawer
 * de gerar. O token gerado só existe no estado deste componente, enquanto o
 * drawer está aberto; ao fechar, ele é descartado.
 */
export function ApiTokenManager({ tokens }: { tokens: ApiTokenListItem[] }) {
  const [open, setOpen] = useState(false);
  /** Token recém-gerado, exibido uma única vez. */
  const [token, setToken] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  // Remonta o formulário a cada abertura, com os campos do zero.
  const [formKey, setFormKey] = useState(0);
  const viewport = useVisualViewport();

  function openSheet() {
    setToken(null);
    setFormKey((key) => key + 1);
    setOpen(true);
  }

  /** Com o token na tela, só fecha depois de confirmar que ele foi copiado. */
  function requestClose() {
    if (token) setConfirmClose(true);
    else setOpen(false);
  }

  function close() {
    setConfirmClose(false);
    setOpen(false);
    setToken(null);
  }

  // Igual ao drawer de lançamento: com o teclado aberto, o drawer fica preso
  // ao topo da área visível, e o cabeçalho nunca some.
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
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">
        O Atalho do iPhone usa um token para registrar as compras com Apple Pay.
        Quem tem o token consegue lançar na sua conta: guarde como uma senha.
      </p>

      <Button
        type="button"
        variant="outline"
        onClick={openSheet}
        className="h-11"
      >
        <Plus aria-hidden />
        Novo token
      </Button>

      {tokens.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum token ativo. Gere um para configurar o Atalho do iPhone.
        </p>
      ) : (
        <ul aria-label="Tokens de API" className="-mx-2 flex flex-col">
          {tokens.map((item) => (
            <li key={item.id}>
              <TokenRow token={item} />
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : requestClose())}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={viewportStyle}
          // Sem foco automático: o teclado só abre quando o usuário toca no campo.
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
        >
          {token ? (
            <CreatedApiToken token={token} onDone={requestClose} />
          ) : (
            <NewApiTokenForm key={formKey} onCreated={setToken} />
          )}

          <AlertDialog
            open={confirmClose}
            onOpenChange={(next) => !next && setConfirmClose(false)}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Você copiou o token?</AlertDialogTitle>
                <AlertDialogDescription>
                  Ele não aparecerá de novo. Se fechar sem copiar, gere outro e
                  revogue este.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Voltar</AlertDialogCancel>
                <AlertDialogAction onClick={close}>Fechar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function TokenRow({ token }: { token: ApiTokenListItem }) {
  return (
    <div className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2">
      <span
        aria-hidden
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
      >
        <KeyRound className="size-1/2" />
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{token.name}</span>
        <span className="truncate font-mono text-xs text-muted-foreground">
          {token.prefix}…
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {token.usage}
        </span>
        {token.blocked ? (
          <span className="mt-1 flex gap-1.5 text-xs text-amber-700 dark:text-amber-400">
            <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>{token.blocked}</span>
          </span>
        ) : null}
      </span>

      <RevokeApiTokenButton tokenId={token.id} tokenName={token.name} />
    </div>
  );
}
