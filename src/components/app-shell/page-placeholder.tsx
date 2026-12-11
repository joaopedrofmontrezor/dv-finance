import { Construction } from "lucide-react";

/** Conteúdo provisório das telas que ainda não foram construídas. */
export function PagePlaceholder({ description }: { description: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-12 text-center text-muted-foreground">
      <Construction className="size-8" aria-hidden />
      <p className="font-medium text-foreground">Em breve</p>
      <p className="max-w-xs text-sm">{description}</p>
    </div>
  );
}
