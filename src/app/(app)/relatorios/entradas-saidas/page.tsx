import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/app-shell/page-placeholder";

export const metadata: Metadata = {
  title: "Entradas x Saídas · Relatórios · DV Finance",
};

export default function IncomeExpensesReportPage() {
  return (
    <PagePlaceholder description="Barras de entradas e saídas por mês ou por dia, com o saldo." />
  );
}
