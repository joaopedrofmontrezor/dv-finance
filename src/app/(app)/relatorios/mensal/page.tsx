import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/app-shell/page-placeholder";

export const metadata: Metadata = {
  title: "Mensal · Relatórios · DV Finance",
};

export default function MonthlyReportPage() {
  return (
    <PagePlaceholder description="Gastos do mês por categoria, com a variação em relação ao mês anterior." />
  );
}
