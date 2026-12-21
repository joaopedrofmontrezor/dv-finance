import { beforeEach, describe, expect, it, vi } from "vitest";

import { handleRecurringCron, type RecurringCronDeps } from "./cron";

const SUMMARY = { date: "2026-12-14", users: 2, created: 3, failed: 0 };

function setup(run: RecurringCronDeps["run"]) {
  return {
    run,
    reportSuccess: vi.fn<RecurringCronDeps["reportSuccess"]>(async () => {}),
    reportFailure: vi.fn<RecurringCronDeps["reportFailure"]>(async () => {}),
  };
}

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("handleRecurringCron", () => {
  it("sem falhas: 200 e aviso de sucesso", async () => {
    const deps = setup(async () => ({ summary: SUMMARY, errors: [] }));

    expect(await handleRecurringCron(deps)).toEqual({
      status: 200,
      body: { ok: true, ...SUMMARY },
    });
    expect(deps.reportSuccess).toHaveBeenCalledOnce();
    expect(deps.reportFailure).not.toHaveBeenCalled();
  });

  it("algum usuário falhou: 500 com o resumo e aviso de falha", async () => {
    const error = new Error("banco fora do ar");
    const summary = { ...SUMMARY, failed: 1 };
    const deps = setup(async () => ({ summary, errors: [error] }));

    // O corpo não traz os erros, só o resumo.
    expect(await handleRecurringCron(deps)).toEqual({
      status: 500,
      body: { ok: false, ...summary },
    });
    expect(deps.reportFailure).toHaveBeenCalledExactlyOnceWith(
      "[recurring] cron: falha em 1 de 2 usuário(s)",
      [error],
    );
    expect(deps.reportSuccess).not.toHaveBeenCalled();
  });

  it("falha geral: 500 e aviso de falha", async () => {
    const error = new Error("banco fora do ar");
    const deps = setup(async () => {
      throw error;
    });

    expect(await handleRecurringCron(deps)).toEqual({
      status: 500,
      body: { ok: false },
    });
    expect(deps.reportFailure).toHaveBeenCalledExactlyOnceWith(
      "[recurring] cron falhou",
      [error],
    );
    expect(deps.reportSuccess).not.toHaveBeenCalled();
  });
});
