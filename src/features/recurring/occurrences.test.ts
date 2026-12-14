import { describe, expect, it } from "vitest";

import {
  backfillConfirmMessage,
  describeSchedule,
  dueOccurrences,
  lastGeneratedOnOnResume,
  listOccurrences,
  needsBackfillConfirmation,
  nextOccurrence,
  type RecurringSchedule,
  type RecurringState,
  ruleStatusLabel,
  scheduleHint,
} from "./occurrences";

const monthly = (
  startDate: string,
  endDate: string | null = null,
): RecurringSchedule => ({ frequency: "monthly", startDate, endDate });

describe("listOccurrences", () => {
  it("mensal: uma por mês, no dia da âncora", () => {
    expect(
      listOccurrences(monthly("2026-10-10"), { until: "2026-12-14" }),
    ).toEqual(["2026-10-10", "2026-11-10", "2026-12-10"]);
  });

  it("inclui o próprio `until` e o dia de início", () => {
    expect(
      listOccurrences(monthly("2026-12-14"), { until: "2026-12-14" }),
    ).toEqual(["2026-12-14"]);
  });

  it("início no futuro: nenhuma ocorrência", () => {
    expect(
      listOccurrences(monthly("2026-12-20"), { until: "2026-12-14" }),
    ).toEqual([]);
  });

  it("dia 31 em mês curto cai no último dia e volta ao 31 depois", () => {
    expect(
      listOccurrences(monthly("2026-01-31"), { until: "2026-05-31" }),
    ).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
      "2026-05-31",
    ]);
  });

  it("dia 30 em fevereiro de ano bissexto cai em 29/02", () => {
    expect(
      listOccurrences(monthly("2028-01-30"), { until: "2028-03-31" }),
    ).toEqual(["2028-01-30", "2028-02-29", "2028-03-30"]);
  });

  it("anual em 29/02: 28/02 nos anos não bissextos", () => {
    expect(
      listOccurrences(
        { frequency: "yearly", startDate: "2028-02-29", endDate: null },
        { until: "2032-12-31" },
      ),
    ).toEqual([
      "2028-02-29",
      "2029-02-28",
      "2030-02-28",
      "2031-02-28",
      "2032-02-29",
    ]);
  });

  it("semanal: a cada 7 dias, atravessando o mês", () => {
    expect(
      listOccurrences(
        { frequency: "weekly", startDate: "2026-11-25", endDate: null },
        { until: "2026-12-14" },
      ),
    ).toEqual(["2026-11-25", "2026-12-02", "2026-12-09"]);
  });

  it("para na data de fim da regra", () => {
    expect(
      listOccurrences(monthly("2026-08-10", "2026-10-31"), {
        until: "2026-12-14",
      }),
    ).toEqual(["2026-08-10", "2026-09-10", "2026-10-10"]);
  });

  it("data de fim no próprio dia de uma ocorrência a inclui", () => {
    expect(
      listOccurrences(monthly("2026-08-10", "2026-09-10"), {
        until: "2026-12-14",
      }),
    ).toEqual(["2026-08-10", "2026-09-10"]);
  });

  it("só depois de `after` (exclusive)", () => {
    expect(
      listOccurrences(monthly("2026-08-10"), {
        after: "2026-10-10",
        until: "2026-12-14",
      }),
    ).toEqual(["2026-11-10", "2026-12-10"]);
  });
});

describe("nextOccurrence", () => {
  it("primeira depois do dia informado", () => {
    expect(nextOccurrence(monthly("2026-01-31"), "2026-02-01")).toBe(
      "2026-02-28",
    );
    expect(nextOccurrence(monthly("2026-01-31"), "2026-02-28")).toBe(
      "2026-03-31",
    );
  });

  it("null quando a regra já acabou", () => {
    expect(
      nextOccurrence(monthly("2026-01-10", "2026-03-31"), "2026-03-10"),
    ).toBeNull();
  });

  it("início no futuro: a própria data de início", () => {
    expect(nextOccurrence(monthly("2027-01-05"), "2026-12-13")).toBe(
      "2027-01-05",
    );
  });
});

describe("dueOccurrences", () => {
  const rule = (overrides: Partial<RecurringState> = {}): RecurringState => ({
    ...monthly("2026-11-10"),
    active: true,
    lastGeneratedOn: null,
    ...overrides,
  });

  it("regra mensal criada hoje com início no mês passado gera as que faltam", () => {
    expect(dueOccurrences(rule(), "2026-12-14")).toEqual([
      "2026-11-10",
      "2026-12-10",
    ]);
  });

  it("rodar de novo depois de gerar não devolve nada (sem duplicar)", () => {
    expect(
      dueOccurrences(rule({ lastGeneratedOn: "2026-12-10" }), "2026-12-14"),
    ).toEqual([]);
  });

  it("um lançamento excluído não volta: só olha depois da última gerada", () => {
    // 2026-11-10 foi gerado e excluído; a última gerada é 2026-12-10.
    expect(
      dueOccurrences(rule({ lastGeneratedOn: "2026-12-10" }), "2027-01-10"),
    ).toEqual(["2027-01-10"]);
  });

  it("regra pausada não gera", () => {
    expect(dueOccurrences(rule({ active: false }), "2026-12-14")).toEqual([]);
  });

  describe("editar a regra só afeta o futuro", () => {
    // Gerada de 10/10 a 10/12; hoje é 14/12.
    const generated = rule({
      startDate: "2026-10-10",
      lastGeneratedOn: "2026-12-10",
    });

    it("antecipar a data de início não recria nem completa o passado", () => {
      const edited = { ...generated, startDate: "2026-06-05" };
      expect(dueOccurrences(edited, "2026-12-14")).toEqual([]);
      // A próxima já segue a âncora nova.
      expect(dueOccurrences(edited, "2027-01-05")).toEqual(["2027-01-05"]);
    });

    it("mudar a data de início para depois da última gerada vale a partir dela", () => {
      const edited = { ...generated, startDate: "2026-12-12" };
      expect(dueOccurrences(edited, "2026-12-14")).toEqual(["2026-12-12"]);
    });
  });
});

describe("lastGeneratedOnOnResume", () => {
  it("pula o período pausado: volta a valer de hoje em diante", () => {
    expect(lastGeneratedOnOnResume("2026-09-10", "2026-12-14")).toBe(
      "2026-12-13",
    );
    // Hoje (14/12) ainda é gerado; o que ficou para trás, não.
    expect(
      dueOccurrences(
        {
          ...monthly("2026-08-14"),
          active: true,
          lastGeneratedOn: lastGeneratedOnOnResume("2026-09-14", "2026-12-14"),
        },
        "2026-12-14",
      ),
    ).toEqual(["2026-12-14"]);
  });

  it("nunca gerada: também começa hoje", () => {
    expect(lastGeneratedOnOnResume(null, "2026-12-14")).toBe("2026-12-13");
  });

  it("já gerada hoje: mantém", () => {
    expect(lastGeneratedOnOnResume("2026-12-14", "2026-12-14")).toBe(
      "2026-12-14",
    );
  });
});

describe("confirmação do retroativo", () => {
  it("só pede com mais de 3 lançamentos", () => {
    expect(needsBackfillConfirmation(["a", "b", "c"])).toBe(false);
    expect(needsBackfillConfirmation(["a", "b", "c", "d"])).toBe(true);
  });

  it("mensagem com a quantidade e os meses", () => {
    const dates = listOccurrences(monthly("2026-03-10"), {
      until: "2026-12-14",
    });
    expect(backfillConfirmMessage(dates)).toBe(
      "Isso vai criar 10 lançamentos, de mar/2026 a dez/2026. Confirmar?",
    );
  });

  it("tudo no mesmo mês", () => {
    const dates = listOccurrences(
      { frequency: "weekly", startDate: "2026-12-01", endDate: null },
      { until: "2026-12-31" },
    );
    expect(backfillConfirmMessage(dates)).toBe(
      "Isso vai criar 5 lançamentos, em dez/2026. Confirmar?",
    );
  });

  it("milhares com separador", () => {
    const dates = listOccurrences(
      { frequency: "weekly", startDate: "2000-01-03", endDate: null },
      { until: "2026-12-14" },
    );
    expect(backfillConfirmMessage(dates)).toMatch(
      /^Isso vai criar 1\.4\d\d lançamentos, de jan\/2000 a dez\/2026\./,
    );
  });
});

describe("describeSchedule", () => {
  it("descreve cada frequência", () => {
    expect(
      describeSchedule({
        frequency: "weekly",
        startDate: "2026-12-09",
        endDate: null,
      }),
    ).toBe("Semanal · quarta-feira");
    expect(describeSchedule(monthly("2026-12-05"))).toBe("Mensal · dia 5");
    expect(
      describeSchedule({
        frequency: "yearly",
        startDate: "2026-03-05",
        endDate: null,
      }),
    ).toBe("Anual · 05/03");
  });
});

describe("scheduleHint", () => {
  it("avisa do último dia nos meses curtos", () => {
    expect(
      scheduleHint({ frequency: "monthly", startDate: "2026-01-31" }),
    ).toBe("Mensal · dia 31. Nos meses mais curtos, no último dia.");
    expect(
      scheduleHint({ frequency: "monthly", startDate: "2026-01-28" }),
    ).toBe("Mensal · dia 28.");
  });

  it("avisa do 29/02 na regra anual", () => {
    expect(scheduleHint({ frequency: "yearly", startDate: "2028-02-29" })).toBe(
      "Anual · 29/02. Fora dos anos bissextos, em 28/02.",
    );
  });
});

describe("ruleStatusLabel", () => {
  const state = (overrides: Partial<RecurringState> = {}): RecurringState => ({
    ...monthly("2026-10-10"),
    active: true,
    lastGeneratedOn: "2026-12-10",
    ...overrides,
  });

  it("ativa: próxima ocorrência ainda não gerada", () => {
    expect(ruleStatusLabel(state(), "2026-12-14")).toBe(
      "Mensal · dia 10 · próxima 10/01/2027",
    );
    expect(ruleStatusLabel(state(), "2026-11-14")).toBe(
      "Mensal · dia 10 · próxima 10/01/2027",
    );
  });

  it("vencida hoje e ainda não gerada: próxima é hoje", () => {
    expect(
      ruleStatusLabel(state({ lastGeneratedOn: "2026-11-10" }), "2026-12-10"),
    ).toBe("Mensal · dia 10 · próxima 10/12");
  });

  it("pausada e encerrada", () => {
    expect(ruleStatusLabel(state({ active: false }), "2026-12-14")).toBe(
      "Pausada · Mensal · dia 10",
    );
    expect(
      ruleStatusLabel(state({ endDate: "2026-12-31" }), "2026-12-14"),
    ).toBe("Encerrada · Mensal · dia 10");
  });
});
