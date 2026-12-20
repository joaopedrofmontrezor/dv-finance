"use client";

import { House, RotateCw, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";
import { getErrorDigest } from "@/lib/error-digest";

type ErrorScreenProps = {
  error: unknown;
  retry: () => void;
  /** Fora do shell: ver `StatusScreen`. */
  standalone?: boolean;
};

/**
 * Conteúdo das telas de erro (`error.tsx`, `global-error.tsx`). Não mostra a
 * mensagem do erro, só o `digest`, que liga a tela ao log do servidor.
 *
 * Também não loga: o erro do servidor já foi logado lá, e o do cliente aparece
 * no console do navegador.
 */
export function ErrorScreen({
  error,
  retry,
  standalone = false,
}: ErrorScreenProps) {
  const digest = getErrorDigest(error);

  return (
    <StatusScreen
      icon={TriangleAlert}
      title="Algo deu errado"
      description="Não foi possível carregar esta tela. Tente de novo em instantes."
      detail={digest ? `Código: ${digest}` : undefined}
      standalone={standalone}
    >
      {/* `retry` busca o conteúdo de novo no servidor; `reset` só renderizaria outra vez. */}
      <Button className="h-11" onClick={() => retry()}>
        <RotateCw aria-hidden />
        Tentar de novo
      </Button>
      <Button asChild variant="outline" className="h-11">
        <Link href="/">
          <House aria-hidden />
          Voltar ao Início
        </Link>
      </Button>
    </StatusScreen>
  );
}
