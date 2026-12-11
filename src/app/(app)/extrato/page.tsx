import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/app-shell/page-placeholder";

export const metadata: Metadata = {
  title: "Extrato · DV Finance",
};

export default function StatementPage() {
  return (
    <PagePlaceholder description="Lançamentos por dia, semana, mês ou ano, com filtros e busca." />
  );
}
