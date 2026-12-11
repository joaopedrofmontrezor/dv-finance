import { LogOut } from "lucide-react";
import type { Metadata } from "next";

import { ThemeSelector } from "@/components/theme-selector";
import { Button } from "@/components/ui/button";
import { signOut } from "@/features/auth/actions";

export const metadata: Metadata = {
  title: "Ajustes · DV Finance",
};

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-8">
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
