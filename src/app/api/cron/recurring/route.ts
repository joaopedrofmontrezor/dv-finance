import { connection } from "next/server";

import { handleRecurringCron } from "@/features/recurring/cron";
import { runRecurringCron } from "@/features/recurring/generate";
import { reportFailure, reportSuccess } from "@/lib/alerts";
import { isCronAuthorized } from "@/lib/cron-auth";

/**
 * Cron diário dos lançamentos recorrentes (SPEC §8), agendado no
 * `vercel.json`. A Vercel envia `Authorization: Bearer <CRON_SECRET>`. O status
 * e o alerta ficam em `handleRecurringCron`.
 */
export async function GET(request: Request) {
  // Com Cache Components, GET pode ser pré-renderizado no build; isto força rodar a cada request.
  await connection();

  if (
    !isCronAuthorized(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const { status, body } = await handleRecurringCron({
    run: () => runRecurringCron(),
    reportSuccess: () => reportSuccess("recurring"),
    reportFailure: (label, errors) => reportFailure("recurring", label, errors),
  });
  return Response.json(body, { status });
}
