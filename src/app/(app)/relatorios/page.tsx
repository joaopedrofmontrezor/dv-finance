import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/app-shell/page-placeholder";

export const metadata: Metadata = {
  title: "Relatórios · DV Finance",
};

export default function ReportsPage() {
  return (
    <PagePlaceholder description="Calendário de gastos, entradas x saídas e relatório mensal por categoria." />
  );
}
