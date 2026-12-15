import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

const arrowClass =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * Setas ‹ › com o rótulo do período no meio e, quando o período na tela não
 * contém hoje, o botão "Hoje". Tudo é link, então o período fica na URL. Usado
 * no extrato e no calendário de Relatórios.
 */
export function PeriodNav({
  label,
  previousHref,
  nextHref,
  todayHref,
  previousLabel = "Período anterior",
  nextLabel = "Próximo período",
}: {
  /** Rótulo calculado no servidor ("Dezembro de 2026"). */
  label: string;
  previousHref: string;
  nextHref: string;
  /**
   * Volta ao período de hoje; `null` quando ele já está na tela. Decidido no
   * servidor, com o "hoje" da requisição, para o HTML não divergir na hidratação.
   */
  todayHref: string | null;
  previousLabel?: string;
  nextLabel?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Link
        href={previousHref}
        scroll={false}
        aria-label={previousLabel}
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
        href={nextHref}
        scroll={false}
        aria-label={nextLabel}
        className={arrowClass}
      >
        <ChevronRight className="size-5" aria-hidden />
      </Link>
    </div>
  );
}
