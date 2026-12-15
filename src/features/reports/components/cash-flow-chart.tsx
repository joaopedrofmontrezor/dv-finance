"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  type TooltipContentProps,
  XAxis,
  YAxis,
} from "recharts";

import { useHideValues } from "@/components/hide-values-provider";
import { Money } from "@/components/money";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "@/components/ui/chart";
import { balanceType } from "@/features/transactions/components/statement-summary";
import { formatCompactAmount } from "@/lib/money";

import {
  dailyAxisTicks,
  type DailyPoint,
  type MonthlyPoint,
} from "../cash-flow";

/** Cores do tema (SPEC §6): verde para entradas, vermelho para saídas. */
const chartConfig = {
  incomeCents: { label: "Entradas", color: "var(--income)" },
  expenseCents: { label: "Saídas", color: "var(--expense)" },
  balanceCents: { label: "Saldo", color: "var(--foreground)" },
  cumulativeCents: { label: "Saldo acumulado", color: "var(--foreground)" },
} satisfies ChartConfig;

const BAR_RADIUS: [number, number, number, number] = [3, 3, 0, 0];

/**
 * Gráfico de entradas x saídas (SPEC §6). No mensal, barras agrupadas de
 * entradas e saídas com o saldo de cada mês; no diário, só as saídas, com o
 * saldo acumulado do mês (as entradas aparecem como subida da linha).
 *
 * Tocar numa coluna mostra o tooltip com os valores em BRL. Com o botão de
 * olho ativo, o eixo Y some e o tooltip mostra `R$ ••••` (via `<Money>`).
 *
 * Sem animação inicial: a cada toque nas setas o gráfico seria redesenhado do
 * zero, e no iPhone a animação atrasa o tooltip. O gráfico fica fora da árvore
 * de acessibilidade: a lista abaixo dele traz os mesmos valores.
 */
export function CashFlowChart(
  props:
    | { mode: "monthly"; points: MonthlyPoint[] }
    | { mode: "daily"; points: DailyPoint[] },
) {
  const { hidden } = useHideValues();

  return (
    <div aria-hidden className="select-none">
      <ChartContainer
        config={chartConfig}
        className="aspect-auto h-60 w-full"
        initialDimension={{ width: 358, height: 240 }}
      >
        <ComposedChart
          data={props.points as readonly (MonthlyPoint | DailyPoint)[]}
          margin={{ top: 8, right: 4, bottom: 0, left: 0 }}
          barGap={2}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} />
          <ReferenceLine y={0} stroke="var(--border)" />
          {props.mode === "monthly" ? (
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              // Com 12 meses em 390 px, mostra um sim, um não quando não cabe.
              interval="equidistantPreserveStart"
              minTickGap={4}
            />
          ) : (
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              ticks={dailyAxisTicks(props.points.length)}
              interval={0}
            />
          )}
          <YAxis
            hide={hidden}
            width={44}
            tickLine={false}
            axisLine={false}
            tickCount={5}
            tickFormatter={(value: number) =>
              formatCompactAmount(Math.round(value))
            }
          />
          <ChartTooltip
            cursor={{ fill: "var(--muted)" }}
            content={(tooltip) => (
              <CashFlowTooltip mode={props.mode} tooltip={tooltip} />
            )}
          />
          <ChartLegend
            verticalAlign="top"
            content={<ChartLegendContent className="pt-0 pb-3" />}
          />
          {props.mode === "monthly" && (
            <Bar
              dataKey="incomeCents"
              fill="var(--color-incomeCents)"
              radius={BAR_RADIUS}
              isAnimationActive={false}
            />
          )}
          <Bar
            dataKey="expenseCents"
            fill="var(--color-expenseCents)"
            radius={BAR_RADIUS}
            isAnimationActive={false}
          />
          <Line
            dataKey={
              props.mode === "monthly" ? "balanceCents" : "cumulativeCents"
            }
            stroke={
              props.mode === "monthly"
                ? "var(--color-balanceCents)"
                : "var(--color-cumulativeCents)"
            }
            strokeWidth={2}
            type="monotone"
            dot={props.mode === "monthly" ? { r: 3 } : false}
            activeDot={{ r: 4 }}
            isAnimationActive={false}
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  );
}

function CashFlowTooltip({
  mode,
  tooltip,
}: {
  mode: "monthly" | "daily";
  tooltip: TooltipContentProps;
}) {
  if (!tooltip.active || !tooltip.payload?.length) return null;
  const point = tooltip.payload[0].payload as MonthlyPoint | DailyPoint;
  const balance =
    mode === "monthly"
      ? (point as MonthlyPoint).balanceCents
      : (point as DailyPoint).cumulativeCents;

  return (
    <div className="grid min-w-40 gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-2 text-xs shadow-xl">
      <p className="font-medium">{point.title}</p>
      <TooltipRow label="Entradas" color="var(--income)">
        <Money cents={point.incomeCents} type="income" />
      </TooltipRow>
      <TooltipRow label="Saídas" color="var(--expense)">
        <Money cents={-point.expenseCents} type="expense" />
      </TooltipRow>
      {balance !== null && (
        <TooltipRow
          label={mode === "monthly" ? "Saldo" : "Saldo acumulado"}
          color="var(--foreground)"
        >
          <Money cents={balance} type={balanceType(balance)} />
        </TooltipRow>
      )}
    </div>
  );
}

function TooltipRow({
  label,
  color,
  children,
}: {
  label: string;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="size-2.5 shrink-0 rounded-[2px]"
        style={{ backgroundColor: color }}
      />
      <span className="flex-1 text-muted-foreground">{label}</span>
      <span className="font-medium">{children}</span>
    </div>
  );
}
