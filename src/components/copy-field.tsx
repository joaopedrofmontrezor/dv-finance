"use client";

import { Check, Copy } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/**
 * Texto para copiar (ex.: a URL do endpoint): campo somente leitura,
 * selecionável, e botão Copiar. Se a área de transferência falhar (PWA do
 * iOS), o texto fica selecionado e o toast explica como copiar à mão.
 */
export function CopyField({
  label,
  value,
  copyLabel = "Copiar",
  copiedMessage = "Copiado.",
}: {
  label: string;
  value: string;
  copyLabel?: string;
  /** Toast de sucesso; nunca deve conter o valor. */
  copiedMessage?: string;
}) {
  const fieldId = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const [copied, setCopied] = useState(false);

  function selectValue() {
    const field = fieldRef.current;
    if (!field) return;
    field.focus();
    field.setSelectionRange(0, field.value.length);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(copiedMessage);
    } catch {
      selectValue();
      toast.error("Não foi possível copiar.", {
        description: "Toque e segure no campo e escolha Copiar.",
      });
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="text-sm leading-none font-medium">
        {label}
      </label>
      <Textarea
        id={fieldId}
        ref={fieldRef}
        value={value}
        readOnly
        rows={2}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        onFocus={(event) => event.currentTarget.select()}
        className="min-h-0 resize-none font-mono break-all"
      />
      <Button type="button" variant="outline" onClick={copy} className="h-11">
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
        {copied ? "Copiado" : copyLabel}
      </Button>
    </div>
  );
}
