import { ReportTabs } from "@/features/reports/components/report-tabs";

/** Relatórios (SPEC §6): as abas ficam no topo de todas as telas. */
export default function ReportsLayout({
  children,
}: LayoutProps<"/relatorios">) {
  return (
    <div className="flex flex-1 flex-col gap-4">
      <ReportTabs />
      {children}
    </div>
  );
}
