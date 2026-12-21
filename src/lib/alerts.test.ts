import { DrizzleQueryError } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { failureText, reportFailure, reportSuccess } from "./alerts";

const URL_SECRET = "00000000-0000-0000-0000-000000000000";
const RECURRING_URL = `https://hc.test/${URL_SECRET}`;
const APPLE_PAY_URL = "https://hc.test/apple-pay";

const env = {
  HEALTHCHECKS_RECURRING_URL: RECURRING_URL,
  HEALTHCHECKS_APPLE_PAY_URL: APPLE_PAY_URL,
};

function fakeFetch(respond: typeof fetch = async () => new Response("OK")) {
  return vi.fn<typeof fetch>(respond);
}

/** Erro do banco com dados na consulta, nos parâmetros e na mensagem. */
function databaseError() {
  const cause = Object.assign(new Error('valor inválido: "Padaria Secreta"'), {
    code: "23505",
    table: "transactions",
    constraint: "transactions_recurrence_key_unique",
    detail: "Key (merchant)=(Padaria Secreta) already exists.",
  });
  return new DrizzleQueryError(
    "insert into transactions",
    ["Padaria Secreta"],
    cause,
  );
}

let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("failureText", () => {
  it("traz o rótulo e uma linha por erro, sem a mensagem nem os dados", () => {
    const text = failureText("cron falhou", [
      databaseError(),
      new TypeError("Padaria Secreta"),
    ]);

    expect(text).toBe(
      [
        "cron falhou",
        "Error (código 23505, tabela transactions, restrição transactions_recurrence_key_unique)",
        "TypeError",
      ].join("\n"),
    );
  });
});

describe("reportSuccess", () => {
  it("chama a URL do check, sem corpo", async () => {
    const fetch = fakeFetch();
    await reportSuccess("apple-pay", { env, fetch });

    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(
      APPLE_PAY_URL,
      expect.objectContaining({ method: "POST", body: "" }),
    );
  });
});

describe("reportFailure", () => {
  it("chama /fail com o texto da falha", async () => {
    const fetch = fakeFetch();
    await reportFailure("recurring", "cron falhou", [new Error("x")], {
      env,
      fetch,
    });

    expect(fetch).toHaveBeenCalledWith(
      `${RECURRING_URL}/fail`,
      expect.objectContaining({ method: "POST", body: "cron falhou\nError" }),
    );
  });

  it("aceita a URL com barra no fim", async () => {
    const fetch = fakeFetch();
    await reportFailure("recurring", "x", [], {
      env: { HEALTHCHECKS_RECURRING_URL: `${RECURRING_URL}/ ` },
      fetch,
    });

    expect(fetch.mock.calls[0]?.[0]).toBe(`${RECURRING_URL}/fail`);
  });
});

describe("envio", () => {
  it.each([undefined, "", "  "])(
    "sem a variável configurada (%j) não faz nada",
    async (url) => {
      const fetch = fakeFetch();
      const deps = { env: { HEALTHCHECKS_RECURRING_URL: url }, fetch };
      await reportSuccess("recurring", deps);
      await reportFailure("recurring", "x", [], deps);

      expect(fetch).not.toHaveBeenCalled();
      expect(consoleError).not.toHaveBeenCalled();
    },
  );

  it("desiste no timeout, sem lançar erro", async () => {
    const fetch = fakeFetch(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal;
          signal?.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    await reportSuccess("recurring", { env, fetch, timeoutMs: 5 });

    expect(consoleError).toHaveBeenCalledWith(
      "[alerts] falha ao enviar o aviso",
      { check: "recurring", name: "TimeoutError" },
    );
  });

  it("não lança erro nem loga a URL quando o envio falha", async () => {
    const fetch = fakeFetch(async (url) => {
      throw new TypeError(`Failed to parse URL from ${String(url)}`);
    });
    await reportFailure("recurring", "x", [], { env, fetch });

    expect(consoleError).toHaveBeenCalledOnce();
    expect(JSON.stringify(consoleError.mock.calls)).not.toContain(URL_SECRET);
  });

  it("loga só o status quando o serviço recusa o aviso", async () => {
    const fetch = fakeFetch(async () => new Response("", { status: 404 }));
    await reportSuccess("recurring", { env, fetch });

    expect(consoleError).toHaveBeenCalledWith("[alerts] aviso recusado", {
      check: "recurring",
      status: 404,
    });
  });
});
