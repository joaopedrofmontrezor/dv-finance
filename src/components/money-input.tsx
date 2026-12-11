"use client";

import { Input } from "@/components/ui/input";
import { digitsToCents, formatCentsInput } from "@/lib/money";
import { cn } from "@/lib/utils";

type MoneyInputProps = Omit<
  React.ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "inputMode" | "name"
> & {
  /** Valor em centavos. */
  value: number;
  onChange: (cents: number) => void;
  /** Nome do campo no formulário: envia os centavos num `<input type="hidden">`. */
  name?: string;
};

/**
 * Campo de valor com digitação "da direita": digitar `2590` mostra `25,90` e
 * devolve `2590` centavos. Só dígitos entram, então o teclado é o numérico
 * puro (`inputMode="numeric"`), sem vírgula. Não é ocultado pelo botão de olho.
 */
export function MoneyInput({
  value,
  onChange,
  name,
  className,
  placeholder = "0,00",
  ...props
}: MoneyInputProps) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
      >
        R$
      </span>
      <Input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={placeholder}
        {...props}
        value={value === 0 ? "" : formatCentsInput(value)}
        onChange={(event) => onChange(digitsToCents(event.target.value))}
        onSelect={keepCaretAtEnd}
        className={cn("pl-10 text-right tabular-nums", className)}
      />
      {name ? <input type="hidden" name={name} value={value} /> : null}
    </div>
  );
}

/**
 * Os dígitos sempre entram pelo fim. Se o cursor parar no meio (toque no
 * campo, setas), volta para o fim. Uma seleção de verdade é respeitada.
 */
function keepCaretAtEnd(event: React.SyntheticEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const end = input.value.length;
  if (
    input.selectionStart === input.selectionEnd &&
    input.selectionEnd !== end
  ) {
    input.setSelectionRange(end, end);
  }
}
