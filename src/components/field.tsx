import { Label } from "@/components/ui/label";

/**
 * Campo de formulário: rótulo (com dica opcional), o controle e a mensagem de
 * erro. O erro leva `data-field-error`, para o formulário rolar até o primeiro
 * campo inválido.
 */
export function Field({
  label,
  hint,
  htmlFor,
  error,
  errorId,
  children,
}: {
  label: string;
  hint?: string;
  /** Sem `htmlFor`, o rótulo é só visual: o grupo tem o próprio `aria-label`. */
  htmlFor?: string;
  error?: string;
  errorId: string;
  children: React.ReactNode;
}) {
  const labelContent = (
    <>
      {label}
      {hint ? (
        <span className="font-normal text-muted-foreground"> · {hint}</span>
      ) : null}
    </>
  );

  return (
    <div className="flex flex-col gap-2">
      {htmlFor ? (
        <Label htmlFor={htmlFor}>{labelContent}</Label>
      ) : (
        <p aria-hidden className="text-sm leading-none font-medium">
          {labelContent}
        </p>
      )}
      {children}
      {error ? (
        <p id={errorId} data-field-error className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
