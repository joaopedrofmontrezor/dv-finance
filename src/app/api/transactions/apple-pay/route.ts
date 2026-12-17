import { revalidatePath } from "next/cache";
import { connection } from "next/server";

import { authenticateApiToken } from "@/features/api-tokens/authenticate";
import { getCategoryBudget } from "@/features/budgets/queries";
import { suggestCategory } from "@/features/categorization/suggest";
import { handleApplePay, MESSAGES } from "@/features/transactions/apple-pay";
import { recordApplePayInDb } from "@/features/transactions/apple-pay-store";

/**
 * Registro de compras pelo Atalho do iPhone (SPEC §5.2). A lógica fica em
 * `handleApplePay`; aqui só entram as dependências reais.
 *
 * Nunca logar o token nem o cabeçalho `Authorization` (§9).
 */
export async function POST(request: Request) {
  await connection();

  try {
    const { status, body } = await handleApplePay(request, {
      authenticate: (req) => authenticateApiToken(req),
      suggestCategory,
      record: recordApplePayInDb,
      // Início, extrato e relatórios mostram o lançamento novo.
      onRecorded: () => revalidatePath("/", "layout"),
      getBudget: getCategoryBudget,
      // A compra já foi gravada: responde sem o alerta da meta.
      onBudgetError: (error) =>
        console.error(
          "[apple-pay] falha ao buscar a meta",
          describeError(error),
        ),
      now: () => new Date(),
    });
    return Response.json(body, { status });
  } catch (error) {
    // Só o tipo do erro: a mensagem de um erro de banco traz a consulta e os
    // parâmetros, e a do token de API tem o hash dele.
    console.error("[apple-pay] falha ao registrar", describeError(error));
    return Response.json({ message: MESSAGES.internalError }, { status: 500 });
  }
}

function describeError(error: unknown) {
  if (!(error instanceof Error)) return { name: typeof error };
  const cause = error.cause as { code?: unknown } | undefined;
  return {
    name: error.name,
    code: typeof cause?.code === "string" ? cause.code : undefined,
  };
}
