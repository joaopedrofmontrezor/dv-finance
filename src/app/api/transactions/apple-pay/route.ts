import { revalidatePath } from "next/cache";
import { after, connection } from "next/server";

import { authenticateApiToken } from "@/features/api-tokens/authenticate";
import { consumeApiTokenRateLimitInDb } from "@/features/api-tokens/rate-limit";
import { getCategoryBudget } from "@/features/budgets/queries";
import { suggestCategory } from "@/features/categorization/suggest";
import { handleApplePay, MESSAGES } from "@/features/transactions/apple-pay";
import { recordApplePayInDb } from "@/features/transactions/apple-pay-store";
import { reportFailure, reportSuccess } from "@/lib/alerts";
import { describeError } from "@/lib/errors";

/**
 * Registro de compras pelo Atalho do iPhone (SPEC §5.2). A lógica fica em
 * `handleApplePay`; aqui só entram as dependências reais.
 *
 * Os alertas (docs/DEPLOY.md) vão no `after()`, para não atrasar a notificação
 * no iPhone. Recusas (400, 401, 429) não avisam nada.
 *
 * Nunca logar o token nem o cabeçalho `Authorization` (§9).
 */
export async function POST(request: Request) {
  await connection();

  let budgetFailed = false;
  try {
    const { status, body } = await handleApplePay(request, {
      authenticate: (req) => authenticateApiToken(req),
      consumeRateLimit: consumeApiTokenRateLimitInDb,
      suggestCategory,
      record: recordApplePayInDb,
      // Início, extrato e relatórios mostram o lançamento novo.
      onRecorded: () => revalidatePath("/", "layout"),
      getBudget: getCategoryBudget,
      // A compra já foi gravada: responde sem o alerta da meta.
      onBudgetError: (error) => {
        budgetFailed = true;
        console.error(
          "[apple-pay] falha ao buscar a meta",
          describeError(error),
        );
        after(() =>
          reportFailure("apple-pay", "[apple-pay] falha ao buscar a meta", [
            error,
          ]),
        );
      },
      now: () => new Date(),
    });
    // Registrou sem nenhuma falha: o check volta ao normal, se estava em alerta.
    if (status < 300 && !budgetFailed) after(() => reportSuccess("apple-pay"));
    return Response.json(body, { status });
  } catch (error) {
    // Sem a consulta nem os parâmetros do banco: os da busca do token de API
    // trazem o hash dele.
    console.error("[apple-pay] falha ao registrar", describeError(error));
    after(() =>
      reportFailure("apple-pay", "[apple-pay] falha ao registrar", [error]),
    );
    return Response.json({ message: MESSAGES.internalError }, { status: 500 });
  }
}
