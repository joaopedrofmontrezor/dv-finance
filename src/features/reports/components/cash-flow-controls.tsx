"use client";

import { useRouter } from "next/navigation";

import { SegmentedControl } from "@/components/segmented-control";

import {
  cashFlowHref,
  type CashFlowMode,
  type CashFlowState,
  MONTH_WINDOWS,
  type MonthWindow,
  withCashFlowMode,
  withMonthWindow,
} from "../cash-flow";

const MODE_OPTIONS = [
  { value: "monthly", label: "Mensal" },
  { value: "daily", label: "Diário" },
] as const satisfies readonly { value: CashFlowMode; label: string }[];

const WINDOW_OPTIONS = MONTH_WINDOWS.map((months) => ({
  value: String(months) as `${MonthWindow}`,
  label: `${months} meses`,
}));

/**
 * Mensal / Diário e, no mensal, a janela de 6 ou 12 meses. Tudo vira URL,
 * então recarregar mantém a escolha.
 */
export function CashFlowControls({ state }: { state: CashFlowState }) {
  const router = useRouter();
  const go = (next: CashFlowState) =>
    router.push(cashFlowHref(next), { scroll: false });

  return (
    <div className="flex gap-2">
      <SegmentedControl
        label="Agrupar por"
        options={MODE_OPTIONS}
        value={state.mode}
        onChange={(mode) => go(withCashFlowMode(state, mode))}
        className="flex-1"
      />
      {state.mode === "monthly" && (
        <SegmentedControl
          label="Quantidade de meses"
          options={WINDOW_OPTIONS}
          value={`${state.months}`}
          onChange={(months) =>
            go(withMonthWindow(state, Number(months) as MonthWindow))
          }
          className="flex-1"
        />
      )}
    </div>
  );
}
