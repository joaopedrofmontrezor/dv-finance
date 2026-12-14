"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { SegmentedControl } from "@/components/segmented-control";
import { isValidDateKey } from "@/lib/dates";
import { cn } from "@/lib/utils";

import {
  shiftStatement,
  type StatementPeriod,
  type StatementState,
  statementHref,
  withCustomRange,
  withPeriod,
} from "../statement-params";

const PERIOD_OPTIONS = [
  { value: "day", label: "Dia" },
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
  { value: "year", label: "Ano" },
  // "Personalizado" não cabe em 390 px ao lado dos outros.
  { value: "custom", label: "Datas", ariaLabel: "Período personalizado" },
] as const satisfies readonly {
  value: StatementPeriod;
  label: string;
  ariaLabel?: string;
}[];

const arrowClass =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * Seletor de período do extrato: Dia / Semana / Mês / Ano / Datas, com as
 * setas ‹ › e o botão "Hoje" quando o período na tela não contém hoje. Tudo
 * vira URL, então recarregar mantém o período.
 */
export function PeriodSelector({
  state,
  label,
  todayHref,
}: {
  state: StatementState;
  /** Rótulo do período, calculado no servidor ("Dezembro de 2026"). */
  label: string;
  /**
   * Volta ao período de hoje; `null` quando ele já está na tela. Decidido no
   * servidor, com o "hoje" da requisição, para o HTML não divergir na hidratação.
   */
  todayHref: string | null;
}) {
  const router = useRouter();

  return (
    <div className="flex flex-col gap-2">
      <SegmentedControl
        label="Período"
        options={PERIOD_OPTIONS}
        value={state.period}
        onChange={(period) =>
          router.push(statementHref(withPeriod(state, period)), {
            scroll: false,
          })
        }
      />

      <div className="flex items-center justify-between gap-2">
        <Link
          href={statementHref(shiftStatement(state, -1))}
          scroll={false}
          aria-label="Período anterior"
          className={arrowClass}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
          <p
            aria-live="polite"
            className="min-w-0 truncate text-center text-base font-semibold"
          >
            {label}
          </p>
          {todayHref && (
            <Link
              href={todayHref}
              scroll={false}
              aria-label="Voltar para hoje"
              className="flex h-9 shrink-0 items-center rounded-full border px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Hoje
            </Link>
          )}
        </div>
        <Link
          href={statementHref(shiftStatement(state, 1))}
          scroll={false}
          aria-label="Próximo período"
          className={arrowClass}
        >
          <ChevronRight className="size-5" aria-hidden />
        </Link>
      </div>

      {state.period === "custom" && (
        <CustomRangeFields
          state={state}
          onChange={(from, to) =>
            router.replace(statementHref(withCustomRange(state, from, to)), {
              scroll: false,
            })
          }
        />
      )}
    </div>
  );
}

/** Campos "De" e "Até" do período personalizado (seletor nativo de data). */
function CustomRangeFields({
  state,
  onChange,
}: {
  state: StatementState;
  onChange: (fromKey: string, toKey: string) => void;
}) {
  const { startKey, endKey } = state.range;

  return (
    // Colunas com mínimo 0: o conteúdo do campo nunca alarga a grade. Abaixo de
    // 360 px um embaixo do outro, para a data do iOS ("14 de dez. de 2026")
    // caber inteira.
    <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <DateInput
        label="De"
        value={startKey}
        onChange={(value) => onChange(value, endKey)}
      />
      <DateInput
        label="Até"
        value={endKey}
        onChange={(value) => onChange(startKey, value)}
      />
    </div>
  );
}

function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (dateKey: string) => void;
}) {
  // Rascunho local: o campo acompanha a digitação/roda de datas enquanto a URL
  // nova carrega, e volta a seguir a URL quando ela muda (ex.: setas ‹ ›).
  const [draft, setDraft] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setDraft(value);
  }

  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
      {label}
      <input
        type="date"
        value={draft}
        max="9999-12-31"
        required
        // Campo limpo ou data incompleta: mantém o período atual.
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          if (isValidDateKey(next)) onChange(next);
        }}
        onBlur={() => {
          if (!isValidDateKey(draft)) setDraft(value);
        }}
        // `text-base`: com fonte < 16px, o Safari do iOS dá zoom ao focar.
        className={cn(
          "h-10 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base text-foreground shadow-xs outline-none dark:bg-input/30",
          "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
          // No Safari do iOS, a aparência nativa ignora a largura e o campo
          // cresce até caber a data, estourando a página. Sem ela, a largura
          // vale e o toque continua abrindo a roda de datas. A linha de baixo
          // tira a margem direita e a centralização que o iOS põe no valor.
          "block appearance-none [-webkit-appearance:none]",
          "[&::-webkit-date-and-time-value]:m-0 [&::-webkit-date-and-time-value]:text-left",
        )}
      />
    </label>
  );
}
