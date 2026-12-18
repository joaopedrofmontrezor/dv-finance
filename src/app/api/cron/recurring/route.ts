import { connection } from "next/server";

import { runRecurringCron } from "@/features/recurring/generate";
import { isCronAuthorized } from "@/lib/cron-auth";
import { describeError } from "@/lib/errors";

/**
 * Cron diário dos lançamentos recorrentes (SPEC §8), agendado no
 * `vercel.json`. A Vercel envia `Authorization: Bearer <CRON_SECRET>`.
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

  try {
    const result = await runRecurringCron();
    console.info("[recurring] cron concluído", result);
    return Response.json({ ok: result.failed === 0, ...result });
  } catch (error) {
    console.error("[recurring] cron falhou", describeError(error));
    return Response.json({ ok: false }, { status: 500 });
  }
}
