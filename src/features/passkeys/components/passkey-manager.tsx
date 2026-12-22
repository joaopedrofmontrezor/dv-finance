"use client";

import { Info, Plus, ScanFace } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { signOutAndReturnTo } from "@/features/auth/actions";
import { keyboardFrame } from "@/lib/keyboard-frame";
import { useVisualViewport } from "@/lib/use-visual-viewport";

import { usePasskeySupport } from "../use-passkey-support";
import { DeletePasskeyButton } from "./delete-passkey-button";
import { type NewPasskeyResult, NewPasskeyForm } from "./new-passkey-form";

/** Passkey como a lista mostra: só nome e data, nunca a chave. */
export type PasskeyListItem = {
  id: string;
  name: string;
  /** Ex.: "Cadastrada hoje". */
  created: string;
};

/**
 * - `ready`: pode cadastrar.
 * - `stale`: a sessão tem mais de 24 h; precisa entrar de novo com a senha.
 * - `unavailable`: passkey desligada neste endereço (previews).
 */
export type PasskeyRegistration = "ready" | "stale" | "unavailable";

const SETTINGS_PATH = "/ajustes/passkeys";

/** Ajustes → Passkeys: lista, Remover e o drawer de cadastrar (#75). */
export function PasskeyManager({
  passkeys,
  registration,
}: {
  passkeys: PasskeyListItem[];
  registration: PasskeyRegistration;
}) {
  const router = useRouter();
  const supported = usePasskeySupport();
  const [open, setOpen] = useState(false);
  // Remonta o formulário a cada abertura, com os campos do zero.
  const [formKey, setFormKey] = useState(0);
  const viewport = useVisualViewport();

  function openSheet() {
    setFormKey((key) => key + 1);
    setOpen(true);
  }

  function handleDone(result: NewPasskeyResult) {
    setOpen(false);
    if (result === "created") toast.success("Passkey cadastrada.");
    // A lista e o estado da sessão vêm do servidor.
    router.refresh();
  }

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
        Com uma passkey, você entra com Face ID ou Touch ID, sem digitar a
        senha. A senha continua valendo, caso a passkey falhe ou você troque de
        aparelho.
      </p>

      {registration === "unavailable" ? (
        <Notice>
          A passkey funciona só no endereço de Production e no localhost. Neste
          endereço, entre com a senha.
        </Notice>
      ) : registration === "stale" ? (
        <div className="flex flex-col gap-3">
          <Notice>
            Por segurança, para cadastrar uma passkey é preciso ter entrado com
            a senha nas últimas 24 horas.
          </Notice>
          <form action={signOutAndReturnTo.bind(null, SETTINGS_PATH)}>
            <Button type="submit" variant="outline" className="h-11 w-full">
              Entrar de novo com a senha
            </Button>
          </form>
        </div>
      ) : supported ? (
        <Button
          type="button"
          variant="outline"
          onClick={openSheet}
          className="h-11"
        >
          <Plus aria-hidden />
          Cadastrar passkey
        </Button>
      ) : null}

      {passkeys.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma passkey cadastrada.
        </p>
      ) : (
        <ul aria-label="Passkeys" className="-mx-2 flex flex-col">
          {passkeys.map((item) => (
            <li key={item.id}>
              <PasskeyRow passkey={item} />
            </li>
          ))}
        </ul>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={viewportStyle}
          // Sem foco automático: o teclado só abre quando o usuário toca no campo.
          onOpenAutoFocus={(event) => event.preventDefault()}
          className="mx-auto max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-md gap-0 rounded-t-2xl p-0 md:border-x"
        >
          <NewPasskeyForm key={formKey} onDone={handleDone} />
        </SheetContent>
      </Sheet>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl border px-3 py-3 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

function PasskeyRow({ passkey }: { passkey: PasskeyListItem }) {
  return (
    <div className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-xl px-2 py-2">
      <span
        aria-hidden
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
      >
        <ScanFace className="size-1/2" />
      </span>

      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">{passkey.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {passkey.created}
        </span>
      </span>

      <DeletePasskeyButton passkeyId={passkey.id} passkeyName={passkey.name} />
    </div>
  );
}
