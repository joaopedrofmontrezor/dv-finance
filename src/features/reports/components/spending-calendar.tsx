"use client";

import { useState } from "react";

import { useHideValues } from "@/components/hide-values-provider";
import { Money } from "@/components/money";
import type { TransactionListItem } from "@/features/transactions/queries";
import { cn } from "@/lib/utils";

import {
  type CalendarDay,
  calendarDayLabel,
  type CalendarWeek,
  type IntensityLevel,
} from "../calendar";
import { DayTransactionsSheet } from "./day-transactions-sheet";

const WEEKDAYS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

/**
 * Fundo de cada nível, no vermelho das saídas. O texto fica na cor normal em
 * todos: até 60% o contraste continua bom nos temas claro e escuro.
 */
const LEVEL_CLASS: Record<IntensityLevel, string> = {
  0: "hover:bg-accent",
  1: "bg-expense/10",
  2: "bg-expense/25",
  3: "bg-expense/40",
  4: "bg-expense/60",
};

/**
 * Grade do mês com o gasto de cada dia (SPEC §6). A cor segue o quartil do
 * dia entre os dias com gasto. Tocar num dia abre o drawer com os lançamentos
 * dele. Com o botão de olho ativo, os valores somem e as cores continuam.
 */
export function SpendingCalendar({
  weeks,
  transactionsByDay,
  now,
}: {
  weeks: CalendarWeek[];
  /** Lançamentos do mês por dia (`yyyy-mm-dd`), do mais recente para o mais antigo. */
  transactionsByDay: Record<string, TransactionListItem[]>;
  /** Momento da requisição, para "Hoje" e "Ontem" no título do drawer. */
  now: Date;
}) {
  const { hidden } = useHideValues();
  const [open, setOpen] = useState(false);
  // Fica com o último dia aberto, para o drawer não esvaziar enquanto fecha.
  const [selected, setSelected] = useState<CalendarDay | null>(null);

  // O dia vem sempre da grade atual: depois de editar um lançamento, o total
  // do drawer acompanha o que o servidor mandou.
  const selectedDay = selected
    ? (weeks.flat().find((day) => day?.dateKey === selected.dateKey) ??
      selected)
    : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((weekday) => (
          <span
            key={weekday}
            aria-hidden
            className="pb-1 text-center text-xs font-medium text-muted-foreground"
          >
            {weekday}
          </span>
        ))}

        {weeks.flat().map((day, index) =>
          day ? (
            <button
              key={day.dateKey}
              type="button"
              aria-haspopup="dialog"
              aria-label={calendarDayLabel(day, hidden)}
              aria-current={day.isToday ? "date" : undefined}
              onClick={() => {
                setSelected(day);
                setOpen(true);
              }}
              className={cn(
                "flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:opacity-80",
                LEVEL_CLASS[day.level],
                day.isToday && "ring-2 ring-foreground ring-inset",
              )}
            >
              <span
                className={cn(
                  "text-xs leading-none tabular-nums",
                  day.isToday ? "font-bold" : "font-medium",
                )}
              >
                {day.day}
              </span>
              {day.expenseCents > 0 && (
                <Money
                  cents={day.expenseCents}
                  compact
                  className="max-w-full truncate text-[0.6875rem] leading-none"
                />
              )}
            </button>
          ) : (
            <span key={`empty-${index}`} aria-hidden />
          ),
        )}
      </div>

      <Legend />

      <DayTransactionsSheet
        open={open}
        onOpenChange={setOpen}
        day={selectedDay}
        transactions={
          selectedDay ? (transactionsByDay[selectedDay.dateKey] ?? []) : []
        }
        now={now}
      />
    </div>
  );
}

/** Do mais claro ao mais escuro: os dias com menos e com mais gasto do mês. */
function Legend() {
  return (
    <div
      aria-hidden
      className="flex items-center justify-end gap-1.5 text-xs text-muted-foreground"
    >
      <span>Menos</span>
      {([1, 2, 3, 4] as const).map((level) => (
        <span
          key={level}
          className={cn("size-3.5 rounded-sm", LEVEL_CLASS[level])}
        />
      ))}
      <span>Mais</span>
    </div>
  );
}
