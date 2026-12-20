import type { LucideIcon } from "lucide-react";

type StatusScreenProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Linha pequena embaixo do texto (ex.: o código do erro). */
  detail?: React.ReactNode;
  /** Botões e links. */
  children?: React.ReactNode;
  /**
   * Fora do shell (sem cabeçalho nem barra inferior): ocupa a tela, cuida das
   * safe areas e o título vira o `<h1>` da página.
   */
  standalone?: boolean;
};

/** Tela de estado (erro, página não encontrada): ícone, texto e ações. */
export function StatusScreen({
  icon: Icon,
  title,
  description,
  detail,
  children,
  standalone = false,
}: StatusScreenProps) {
  const Heading = standalone ? "h1" : "h2";

  const content = (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center">
      <Icon className="size-8 text-muted-foreground" aria-hidden />
      <Heading className="text-lg font-semibold tracking-tight">
        {title}
      </Heading>
      <p className="max-w-xs text-sm text-muted-foreground">{description}</p>
      {detail ? (
        <p className="font-mono text-xs text-muted-foreground">{detail}</p>
      ) : null}
      {children ? (
        <div className="mt-3 flex w-full max-w-xs flex-col gap-2">
          {children}
        </div>
      ) : null}
    </div>
  );

  if (!standalone) return content;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col pt-[max(1rem,env(safe-area-inset-top))] px-safe pb-[max(1rem,env(safe-area-inset-bottom))]">
      {content}
    </main>
  );
}
