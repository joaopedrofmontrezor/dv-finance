"use client";

import { Archive, ArchiveRestore, Loader2, X } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { SegmentedControl } from "@/components/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import type { CategoryType } from "@/lib/db/schema/categories";

import {
  type CategoryActionResult,
  createCategory,
  updateCategory,
} from "../actions";
import {
  type CategoryColor,
  FALLBACK_CATEGORY_COLOR,
  isCategoryColor,
} from "../colors";
import {
  type CategoryIconName,
  FALLBACK_CATEGORY_ICON,
  isCategoryIconName,
} from "../icons";
import type { ManagedCategory } from "../queries";
import {
  CATEGORY_NAME_MAX_LENGTH,
  type CategoryField,
  type CategoryFormValues,
  getCategoryFieldErrors,
  newCategoryInputSchema,
} from "../schemas";
import { archiveWithUndo, unarchive } from "./archive-actions";
import { CategoryIcon } from "./category-icon";
import { ColorPicker } from "./color-picker";
import { IconPicker } from "./icon-picker";

const TYPE_OPTIONS = [
  { value: "expense", label: "Saída", activeClassName: "text-expense" },
  { value: "income", label: "Entrada", activeClassName: "text-income" },
] as const;

/** Cor sugerida para uma categoria nova. */
const NEW_CATEGORY_COLOR: CategoryColor = "blue";

type FieldErrors = Partial<Record<CategoryField, string>>;

/**
 * Formulário de nova categoria e de edição. O tipo só é escolhido na criação.
 * Na edição, o fim do formulário tem Arquivar (ou Desarquivar).
 */
export function CategoryForm({
  category,
  defaultType,
  onDone,
}: {
  /** Ausente = nova categoria. */
  category?: ManagedCategory;
  /** Tipo inicial de uma categoria nova (a aba aberta). */
  defaultType: CategoryType;
  /** Fecha o drawer; recebe o tipo da categoria salva. */
  onDone: (type: CategoryType) => void;
}) {
  const isEdit = category !== undefined;
  const formId = useId();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});

  const [type, setType] = useState<CategoryType>(category?.type ?? defaultType);
  const [name, setName] = useState(category?.name ?? "");
  // Ícone ou cor fora da lista (gravados antes de uma mudança na lista)
  // começam no padrão; só são trocados se o usuário salvar.
  const [icon, setIcon] = useState<CategoryIconName>(() =>
    category && isCategoryIconName(category.icon)
      ? category.icon
      : FALLBACK_CATEGORY_ICON,
  );
  const [color, setColor] = useState<CategoryColor>(() => {
    if (!category) return NEW_CATEGORY_COLOR;
    return isCategoryColor(category.color)
      ? category.color
      : FALLBACK_CATEGORY_COLOR;
  });

  function clearError(field: CategoryField) {
    setErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current,
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const values: CategoryFormValues = { type, name, icon, color };
    const check = newCategoryInputSchema.safeParse(values);
    if (!check.success) {
      setErrors(getCategoryFieldErrors(check.error));
      return;
    }

    startTransition(async () => {
      let result: CategoryActionResult;
      try {
        result = isEdit
          ? await updateCategory(category.id, values)
          : await createCategory(values);
      } catch {
        toast.error("Sem conexão com o servidor. Tente de novo.");
        return;
      }

      if (result.ok) {
        toast.success(isEdit ? "Categoria atualizada." : "Categoria criada.");
        onDone(type);
      } else if (result.fieldErrors) {
        setErrors(result.fieldErrors);
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleArchiveToggle() {
    if (!category || pending) return;
    startTransition(async () => {
      const done = category.archived
        ? await unarchive(category.id)
        : await archiveWithUndo(category.id);
      if (done) onDone(category.type);
    });
  }

  const errorId = (field: CategoryField) => `${formId}-${field}-error`;
  const describedBy = (field: CategoryField) =>
    errors[field] ? errorId(field) : undefined;

  const typeLabel = type === "expense" ? "Saída" : "Entrada";

  return (
    <form
      id={formId}
      onSubmit={handleSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b py-2 px-safe">
        <SheetClose asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-ml-2 size-11 rounded-full"
            aria-label="Fechar"
          >
            <X className="size-5" aria-hidden />
          </Button>
        </SheetClose>

        <SheetTitle className="truncate text-base">
          {isEdit ? "Editar categoria" : "Nova categoria"}
        </SheetTitle>
        <SheetDescription className="sr-only">
          Nome, ícone e cor da categoria.
        </SheetDescription>

        <Button
          type="submit"
          disabled={pending}
          className="-mr-1 h-10 min-w-20 rounded-full px-4"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-label="Salvando" />
          ) : (
            "Salvar"
          )}
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain pt-4 px-safe pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Prévia de como a categoria vai aparecer. */}
        <div className="flex items-center gap-3" aria-hidden>
          <CategoryIcon icon={icon} color={color} className="size-12" />
          <div className="flex min-w-0 flex-col">
            <span className="truncate font-medium">
              {name.trim() || "Nome da categoria"}
            </span>
            <span className="text-sm text-muted-foreground">
              {typeLabel}
              {category?.archived ? " · Arquivada" : null}
            </span>
          </div>
        </div>

        {isEdit ? null : (
          <SegmentedControl
            label="Tipo da categoria"
            options={TYPE_OPTIONS}
            value={type}
            onChange={setType}
          />
        )}

        <Field
          label="Nome"
          htmlFor={`${formId}-name`}
          error={errors.name}
          errorId={errorId("name")}
        >
          <Input
            id={`${formId}-name`}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError("name");
            }}
            maxLength={CATEGORY_NAME_MAX_LENGTH}
            placeholder="Ex.: Academia"
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="done"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={describedBy("name")}
            className="h-11"
          />
        </Field>

        <Field label="Ícone" error={errors.icon} errorId={errorId("icon")}>
          <IconPicker
            value={icon}
            color={color}
            onChange={(next) => {
              setIcon(next);
              clearError("icon");
            }}
            describedBy={describedBy("icon")}
          />
        </Field>

        <Field label="Cor" error={errors.color} errorId={errorId("color")}>
          <ColorPicker
            value={color}
            onChange={(next) => {
              setColor(next);
              clearError("color");
            }}
            describedBy={describedBy("color")}
          />
        </Field>

        {errors.type ? (
          <p className="text-sm text-destructive">{errors.type}</p>
        ) : null}

        {isEdit ? (
          <div className="mt-2 flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={handleArchiveToggle}
              className="h-11"
            >
              {category.archived ? (
                <>
                  <ArchiveRestore aria-hidden />
                  Desarquivar categoria
                </>
              ) : (
                <>
                  <Archive aria-hidden />
                  Arquivar categoria
                </>
              )}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {category.archived
                ? "Ela volta a aparecer no cadastro de lançamentos."
                : "Ela some do cadastro de lançamentos, mas os lançamentos antigos continuam com ela."}
            </p>
          </div>
        ) : null}
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  errorId,
  children,
}: {
  label: string;
  /** Sem `htmlFor`, o rótulo é só visual: o grupo tem o próprio `aria-label`. */
  htmlFor?: string;
  error?: string;
  errorId: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {htmlFor ? (
        <Label htmlFor={htmlFor}>{label}</Label>
      ) : (
        <p aria-hidden className="text-sm leading-none font-medium">
          {label}
        </p>
      )}
      {children}
      {error ? (
        <p id={errorId} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
