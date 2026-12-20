import { House, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { StatusScreen } from "@/components/status-screen";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Página não encontrada · DV Finance",
};

/**
 * URL que não existe (ou `notFound()`). Fica no layout raiz, sem o shell.
 * Server Component e sem interatividade: o Next manda este arquivo com todas
 * as páginas do app.
 */
export default function NotFound() {
  return (
    <StatusScreen
      icon={SearchX}
      title="Página não encontrada"
      description="O endereço que você abriu não existe ou foi removido."
      standalone
    >
      <Button asChild className="h-11">
        <Link href="/">
          <House aria-hidden />
          Voltar ao Início
        </Link>
      </Button>
    </StatusScreen>
  );
}
