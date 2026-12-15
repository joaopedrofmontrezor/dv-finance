"use client";

import { Pie, PieChart, Sector, type PieSectorShapeProps } from "recharts";

import { Money } from "@/components/money";
import { ChartContainer } from "@/components/ui/chart";
import {
  categoryChartColorClass,
  FALLBACK_CATEGORY_COLOR,
} from "@/features/categories/colors";

export type DonutSlice = {
  key: string;
  /** Token da paleta da categoria; "A categorizar" usa o cinza. */
  color: string;
  totalCents: number;
};

const SIZE = 208;

/**
 * Rosca dos gastos do mês por categoria (SPEC §6), com o total no centro.
 * Cada fatia tem a cor da categoria, que acompanha o tema claro/escuro (a
 * classe de texto da paleta pinta a fatia via `currentColor`).
 *
 * Sem tooltip nem animação: a lista abaixo traz os mesmos valores e é o
 * equivalente acessível, então o gráfico fica fora da árvore de
 * acessibilidade. Com o botão de olho, o total do centro vira `R$ ••••`; as
 * fatias continuam.
 */
export function CategoryDonut({
  slices,
  totalCents,
}: {
  slices: DonutSlice[];
  totalCents: number;
}) {
  return (
    <div aria-hidden className="relative mx-auto select-none">
      <ChartContainer
        config={{}}
        className="aspect-square"
        style={{ width: SIZE }}
        initialDimension={{ width: SIZE, height: SIZE }}
      >
        <PieChart accessibilityLayer={false}>
          <Pie
            data={slices}
            dataKey="totalCents"
            nameKey="key"
            innerRadius="64%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            stroke="var(--background)"
            strokeWidth={2}
            isAnimationActive={false}
            shape={SliceShape}
          />
        </PieChart>
      </ChartContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        <span className="text-xs text-muted-foreground">Saídas</span>
        <Money cents={totalCents} className="text-base font-semibold" />
      </div>
    </div>
  );
}

function SliceShape(props: PieSectorShapeProps) {
  const slice = props.payload as DonutSlice | undefined;
  return (
    <Sector
      {...props}
      fill="currentColor"
      className={categoryChartColorClass(
        slice?.color ?? FALLBACK_CATEGORY_COLOR,
      )}
    />
  );
}
