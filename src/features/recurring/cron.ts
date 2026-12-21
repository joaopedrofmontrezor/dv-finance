import { describeError } from "@/lib/errors";

/** Resumo de uma execução do cron: vai para o log e para o corpo da resposta. */
export type RecurringCronSummary = {
  date: string;
  users: number;
  created: number;
  failed: number;
};

export type RecurringCronDeps = {
  /** `errors`: um por usuário que falhou, só para o alerta. */
  run: () => Promise<{ summary: RecurringCronSummary; errors: unknown[] }>;
  reportSuccess: () => Promise<void>;
  reportFailure: (label: string, errors: unknown[]) => Promise<void>;
};

/**
 * Roda o cron e decide o status e o alerta (SPEC §8). Se algum usuário falhar,
 * responde 500, para a Vercel não mostrar a execução como sucesso. Os outros
 * usuários já foram gerados, e rodar de novo não duplica nada.
 */
export async function handleRecurringCron(deps: RecurringCronDeps): Promise<{
  status: number;
  body: { ok: boolean } & Partial<RecurringCronSummary>;
}> {
  try {
    const { summary, errors } = await deps.run();
    if (summary.failed > 0) {
      console.error("[recurring] cron concluído com falhas", { ...summary });
      await deps.reportFailure(
        `[recurring] cron: falha em ${summary.failed} de ${summary.users} usuário(s)`,
        errors,
      );
      return { status: 500, body: { ok: false, ...summary } };
    }

    console.info("[recurring] cron concluído", summary);
    await deps.reportSuccess();
    return { status: 200, body: { ok: true, ...summary } };
  } catch (error) {
    console.error("[recurring] cron falhou", describeError(error));
    await deps.reportFailure("[recurring] cron falhou", [error]);
    return { status: 500, body: { ok: false } };
  }
}
