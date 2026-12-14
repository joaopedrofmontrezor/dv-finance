import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { CategoryManager } from "@/features/categories/components/category-manager";
import { parseCategoryTypeParam } from "@/features/categories/params";
import { listManagedCategories } from "@/features/categories/queries";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Categorias · DV Finance",
};

export default function CategoriesPage({
  searchParams,
}: PageProps<"/ajustes/categorias">) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Link
          href="/ajustes"
          className="-ml-1 flex min-h-11 items-center gap-1 self-start rounded-md pr-2 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Ajustes
        </Link>
        <h2 className="text-xl font-semibold tracking-tight">Categorias</h2>
      </div>

      <Suspense fallback={<CategoriesFallback />}>
        <Categories searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** Ajustes → Categorias: o tipo da aba vem da URL (`?tipo=entrada`). */
async function Categories({
  searchParams,
}: Pick<PageProps<"/ajustes/categorias">, "searchParams">) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const type = parseCategoryTypeParam(params.tipo);
  const { active, archived } = await listManagedCategories(user.id, type);

  return <CategoryManager type={type} active={active} archived={archived} />;
}

function CategoriesFallback() {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Carregando…
    </p>
  );
}
