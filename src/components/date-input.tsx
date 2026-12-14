"use client";

import { cn } from "@/lib/utils";

/**
 * Campo de data nativo (`yyyy-mm-dd`), que no iPhone abre a roda de datas do
 * sistema. Vazio é permitido: quem usa decide o que isso significa.
 */
export function DateInput({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <input
      type="date"
      max="9999-12-31"
      {...props}
      // `text-base`: com fonte < 16px, o Safari do iOS dá zoom ao focar.
      className={cn(
        "h-11 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base text-foreground shadow-xs outline-none dark:bg-input/30",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
        // No Safari do iOS, a aparência nativa ignora a largura e o campo
        // cresce até caber a data, estourando a página (#47). Sem ela, a
        // largura vale e o toque continua abrindo a roda de datas. A linha de
        // baixo tira a margem direita e a centralização que o iOS põe no valor.
        "block appearance-none [-webkit-appearance:none]",
        "[&::-webkit-date-and-time-value]:m-0 [&::-webkit-date-and-time-value]:text-left",
        className,
      )}
    />
  );
}
