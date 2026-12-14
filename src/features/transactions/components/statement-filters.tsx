"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import type { CategoryFilterOptions } from "@/features/categories/queries";
import type { TransactionType } from "@/lib/db/schema/transactions";
import { cn } from "@/lib/utils";

import {
  countActiveFilters,
  EMPTY_FILTERS,
  normalizeSearch,
  type StatementFilters as Filters,
  type StatementState,
  statementHref,
  UNCATEGORIZED,
  withFilters,
} from "../statement-params";

/** Espera depois da última tecla antes de buscar. */
const SEARCH_DEBOUNCE_MS = 300;

const TYPE_OPTIONS = [
  { value: "all", label: "Todos" },
  { value: "expense", label: "Saídas", activeClassName: "text-expense" },
  { value: "income", label: "Entradas", activeClassName: "text-income" },
] as const;

const NATURE_OPTIONS = [
  { value: "all", label: "Todos" },
  { value: "fixed", label: "Fixos" },
  { value: "variable", label: "Variáveis" },
] as const;

/** Valor do `<select>` de categoria para "todas". */
const ALL_CATEGORIES = "";

const fieldClass = cn(
  "h-10 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-base shadow-xs outline-none dark:bg-input/30",
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
);

/**
 * Busca por descrição (sempre à vista) e painel de filtros: tipo, categoria
 * (ou "Sem categoria"; as arquivadas ficam num grupo no fim) e fixo/variável.
 * Cada mudança vira URL.
 */
export function StatementFilters({
  state,
  categories,
}: {
  state: StatementState;
  categories: CategoryFilterOptions;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const active = countActiveFilters(state.filters);

  function apply(changes: Partial<Filters>) {
    router.replace(statementHref(withFilters(state, changes)), {
      scroll: false,
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <SearchField
          value={state.filters.search}
          onSearch={(search) => apply({ search })}
        />
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className={cn("h-10 shrink-0", active > 0 && "border-foreground")}
        >
          <SlidersHorizontal aria-hidden />
          Filtros
          {active > 0 && (
            <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-xs text-background">
              {active}
              <span className="sr-only"> ativos</span>
            </span>
          )}
        </Button>
      </div>

      {open && (
        <FilterPanel
          id={panelId}
          filters={state.filters}
          categories={categories}
          onChange={apply}
          onClear={() =>
            apply({ ...EMPTY_FILTERS, search: state.filters.search })
          }
        />
      )}
    </div>
  );
}

function FilterPanel({
  id,
  filters,
  categories,
  onChange,
  onClear,
}: {
  id: string;
  filters: Filters;
  categories: CategoryFilterOptions;
  onChange: (changes: Partial<Filters>) => void;
  onClear: () => void;
}) {
  const categoryId = useId();

  /** Ao escolher um tipo, a categoria do outro tipo deixa de valer. */
  function changeType(type: TransactionType | null) {
    const keepsCategory =
      !type ||
      !filters.category ||
      filters.category === UNCATEGORIZED ||
      [...categories[type], ...categories.archived].some(
        (category) =>
          category.id === filters.category && category.type === type,
      );
    onChange({ type, ...(keepsCategory ? {} : { category: null }) });
  }

  const groups = (["expense", "income"] as const).filter(
    (type) => !filters.type || filters.type === type,
  );
  const archived = categories.archived.filter(
    (category) => !filters.type || filters.type === category.type,
  );

  return (
    <div
      id={id}
      role="group"
      aria-label="Filtros"
      className="flex flex-col gap-4 rounded-xl border p-3"
    >
      <SegmentedControl
        label="Tipo"
        options={TYPE_OPTIONS}
        value={filters.type ?? "all"}
        onChange={(value) => changeType(value === "all" ? null : value)}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={categoryId} className="text-sm font-medium">
          Categoria
        </label>
        <select
          id={categoryId}
          value={filters.category ?? ALL_CATEGORIES}
          onChange={(event) =>
            onChange({ category: event.target.value || null })
          }
          className={fieldClass}
        >
          <option value={ALL_CATEGORIES}>Todas</option>
          <option value={UNCATEGORIZED}>Sem categoria</option>
          {groups.map((type) => (
            <optgroup
              key={type}
              label={type === "expense" ? "Saídas" : "Entradas"}
            >
              {categories[type].map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </optgroup>
          ))}
          {archived.length > 0 ? (
            <optgroup label="Arquivadas">
              {archived.map((category) => (
                <option key={category.id} value={category.id}>
                  {/* Sem tipo escolhido, o tipo desfaz nomes iguais (ex.: Outros). */}
                  {filters.type
                    ? category.name
                    : `${category.name} (${category.type === "expense" ? "saída" : "entrada"})`}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </div>

      {filters.type !== "income" && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium" aria-hidden>
            Fixos ou variáveis
          </span>
          <SegmentedControl
            label="Fixos ou variáveis"
            options={NATURE_OPTIONS}
            value={filters.nature ?? "all"}
            onChange={(value) =>
              onChange({ nature: value === "all" ? null : value })
            }
          />
        </div>
      )}

      <Button
        type="button"
        variant="ghost"
        onClick={onClear}
        disabled={countActiveFilters(filters) === 0}
        className="self-end"
      >
        Limpar filtros
      </Button>
    </div>
  );
}

/**
 * Busca com espera entre teclas. O texto digitado fica local (com os espaços
 * que a URL descarta) e volta a seguir a URL quando ela muda por fora.
 */
function SearchField({
  value,
  onSearch,
}: {
  value: string;
  onSearch: (search: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    if (normalizeSearch(draft) !== value) setDraft(value);
  }

  // Sempre a versão mais recente de `onSearch`, sem reiniciar a espera.
  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  });

  useEffect(() => {
    if (normalizeSearch(draft) === value) return;
    const timer = setTimeout(
      () => onSearchRef.current(draft),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [draft, value]);

  return (
    <div className="relative min-w-0 flex-1">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Buscar descrição"
        aria-label="Buscar pela descrição"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={100}
        className={cn(
          fieldClass,
          "pr-10 pl-9 [&::-webkit-search-cancel-button]:hidden",
        )}
      />
      {draft && (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => setDraft("")}
          className="absolute top-1/2 right-0 flex size-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
