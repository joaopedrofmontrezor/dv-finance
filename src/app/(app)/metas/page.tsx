import type { Metadata } from "next";

import { PagePlaceholder } from "@/components/app-shell/page-placeholder";

export const metadata: Metadata = {
  title: "Metas · DV Finance",
};

export default function BudgetsPage() {
  return (
    <PagePlaceholder description="Limites mensais de gasto por categoria." />
  );
}
