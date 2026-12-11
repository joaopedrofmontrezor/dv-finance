"use client";

import { CalendarDays } from "lucide-react";

import { formatDateKey } from "@/lib/dates";
import { cn } from "@/lib/utils";

const chipClass =
  "relative flex min-h-10 items-center justify-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors";

/**
 * Data do lançamento: atalhos "Hoje" e "Ontem" e o seletor nativo para outro
 * dia. O seletor fica invisível por cima do terceiro botão, então um toque no
 * iPhone abre direto a roda de datas do sistema.
 */
export function DateField({
  value,
  onChange,
  today,
  yesterday,
  invalid,
  describedBy,
}: {
  /** Dia escolhido, `yyyy-mm-dd`. */
  value: string;
  onChange: (dateKey: string) => void;
  today: string;
  yesterday: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const isOther = value !== today && value !== yesterday;

  return (
    <div
      role="group"
      aria-label="Data"
      aria-describedby={describedBy}
      className="flex flex-wrap gap-2"
    >
      <ShortcutChip
        label="Hoje"
        selected={value === today}
        onClick={() => onChange(today)}
      />
      <ShortcutChip
        label="Ontem"
        selected={value === yesterday}
        onClick={() => onChange(yesterday)}
      />

      <label
        className={cn(
          chipClass,
          "cursor-pointer has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
          isOther
            ? "border-foreground bg-foreground text-background"
            : "text-muted-foreground hover:text-foreground",
          invalid && "border-destructive",
        )}
      >
        <CalendarDays className="size-4" aria-hidden />
        <span>{isOther && value ? formatDateKey(value) : "Outra data"}</span>
        <input
          type="date"
          value={value}
          max="9999-12-31"
          aria-label="Escolher outra data"
          aria-invalid={invalid || undefined}
          // Sem dia (o usuário limpou o campo), volta para hoje.
          onChange={(event) => onChange(event.target.value || today)}
          onClick={openPicker}
          // `text-base`: com fonte < 16px, o Safari do iOS dá zoom ao focar.
          className="absolute inset-0 cursor-pointer text-base opacity-0"
        />
      </label>
    </div>
  );
}

/** No desktop, abre o calendário com um clique em qualquer ponto do botão. */
function openPicker(event: React.MouseEvent<HTMLInputElement>) {
  try {
    event.currentTarget.showPicker?.();
  } catch {
    // Já aberto ou não suportado: o clique nativo resolve.
  }
}

function ShortcutChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        chipClass,
        "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        selected
          ? "border-foreground bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}
