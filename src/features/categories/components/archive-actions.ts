import { toast } from "sonner";

import { archiveCategory, unarchiveCategory } from "../actions";

const OFFLINE = "Sem conexão com o servidor. Tente de novo.";

/**
 * Arquiva e avisa, com **Desfazer** no toast. Não pede confirmação: dá para
 * desfazer. Devolve se deu certo.
 */
export async function archiveWithUndo(id: string): Promise<boolean> {
  try {
    const result = await archiveCategory(id);
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
  } catch {
    toast.error(OFFLINE);
    return false;
  }

  toast.success("Categoria arquivada.", {
    description: "Ela some do cadastro de lançamentos.",
    action: { label: "Desfazer", onClick: () => void unarchive(id) },
  });
  return true;
}

/** Desarquiva e avisa. Devolve se deu certo. */
export async function unarchive(id: string): Promise<boolean> {
  try {
    const result = await unarchiveCategory(id);
    if (!result.ok) {
      toast.error(result.error);
      return false;
    }
  } catch {
    toast.error(OFFLINE);
    return false;
  }

  toast.success("Categoria desarquivada.");
  return true;
}
