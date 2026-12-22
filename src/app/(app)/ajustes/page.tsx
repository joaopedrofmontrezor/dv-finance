import {
  ChevronRight,
  KeyRound,
  LogOut,
  Repeat2,
  ScanFace,
  Smartphone,
  Tags,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ThemeSelector } from "@/components/theme-selector";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";

export const metadata: Metadata = {
  title: "Ajustes · DV Finance",
};

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-8">
      <section
        aria-labelledby="finance-heading"
        className="flex flex-col gap-3"
      >
        <h2 id="finance-heading" className="text-sm font-medium">
          Finanças
        </h2>
        <Link
          href="/ajustes/categorias"
          className="flex min-h-14 items-center gap-3 rounded-xl border px-3 transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Tags className="size-5 text-muted-foreground" aria-hidden />
          <span className="flex-1">Categorias</span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
        <Link
          href="/ajustes/recorrentes"
          className="flex min-h-14 items-center gap-3 rounded-xl border px-3 transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Repeat2 className="size-5 text-muted-foreground" aria-hidden />
          <span className="flex-1">Recorrentes</span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
        <Link
          href="/ajustes/tokens"
          className="flex min-h-14 items-center gap-3 rounded-xl border px-3 transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <KeyRound className="size-5 text-muted-foreground" aria-hidden />
          <span className="flex-1">Tokens de API</span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
        <Link
          href="/ajustes/atalho"
          className="flex min-h-14 items-center gap-3 rounded-xl border px-3 transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Smartphone className="size-5 text-muted-foreground" aria-hidden />
          <span className="flex-1">Atalho do iPhone</span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
      </section>

      <section aria-labelledby="theme-heading" className="flex flex-col gap-3">
        <h2 id="theme-heading" className="text-sm font-medium">
          Tema
        </h2>
        <ThemeSelector />
      </section>

      <section
        aria-labelledby="account-heading"
        className="flex flex-col gap-3"
      >
        <h2 id="account-heading" className="text-sm font-medium">
          Conta
        </h2>
        <Link
          href="/ajustes/passkeys"
          className="flex min-h-14 items-center gap-3 rounded-xl border px-3 transition-colors outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ScanFace className="size-5 text-muted-foreground" aria-hidden />
          <span className="flex-1">Passkeys (Face ID)</span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
        </Link>
        <form action={signOut}>
          <Button type="submit" variant="outline" className="h-11 w-full">
            <LogOut aria-hidden />
            Sair
          </Button>
        </form>
      </section>
    </div>
  );
}
