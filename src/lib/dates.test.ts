import { describe, expect, it } from "vitest";

import {
  addDaysToKey,
  addMonthsToKey,
  addYearsToKey,
  dateKeyToNoon,
  dateKeyToOccurredAt,
  daysLeftInMonth,
  formatDateKey,
  formatDayHeading,
  formatDayMonthNumeric,
  formatLongDay,
  formatMonthShort,
  formatMonthYearShort,
  formatPeriodLabel,
  formatRangeLabel,
  formatRelativeDateTime,
  formatRelativeDay,
  formatShortDay,
  getCustomRange,
  getPeriodRange,
  isDateKeyInRange,
  isValidDateKey,
  monthToDateRange,
  rangeLengthInDays,
  rangeToInstants,
  samePeriodLastMonth,
  shiftPeriod,
  shiftRange,
  toDateKey,
  todayKey,
  yesterdayKey,
} from "./dates";

describe("toDateKey", () => {
  it("usa o dia de São Paulo, não o de UTC", () => {
    // 02:00 UTC do dia 11 = 23:00 do dia 10 em São Paulo.
    expect(toDateKey(new Date("2026-12-11T02:00:00Z"))).toBe("2026-12-10");
    expect(toDateKey(new Date("2026-12-11T03:00:00Z"))).toBe("2026-12-11");
  });
});

describe("todayKey / yesterdayKey", () => {
  it("calcula hoje e ontem no fuso de São Paulo", () => {
    const now = new Date("2026-12-11T02:30:00Z"); // 23:30 de 10/12 em SP
    expect(todayKey(now)).toBe("2026-12-10");
    expect(yesterdayKey(now)).toBe("2026-12-09");
  });

  it("vira o mês e o ano", () => {
    const now = new Date("2027-01-01T15:00:00Z");
    expect(todayKey(now)).toBe("2027-01-01");
    expect(yesterdayKey(now)).toBe("2026-12-31");
  });
});

describe("isValidDateKey", () => {
  it.each(["2026-12-10", "2024-02-29", "2026-01-01"])("aceita %s", (key) => {
    expect(isValidDateKey(key)).toBe(true);
  });

  it.each([
    "",
    "2026-02-30",
    "2025-02-29",
    "2026-13-01",
    "2026-12-1",
    "10/12/2026",
    "2026-12-10T00:00",
  ])("rejeita %j", (key) => {
    expect(isValidDateKey(key)).toBe(false);
  });
});

describe("dateKeyToOccurredAt", () => {
  const now = new Date("2026-12-11T13:45:10Z"); // 10:45 de 11/12 em SP

  it("hoje vira o momento atual", () => {
    expect(dateKeyToOccurredAt("2026-12-11", now)).toEqual(now);
  });

  it("outro dia vira 12:00 de São Paulo", () => {
    expect(dateKeyToOccurredAt("2026-12-10", now).toISOString()).toBe(
      "2026-12-10T15:00:00.000Z",
    );
    expect(dateKeyToOccurredAt("2026-12-20", now).toISOString()).toBe(
      "2026-12-20T15:00:00.000Z",
    );
  });

  it("o dia gravado volta como o mesmo dia", () => {
    for (const key of ["2026-01-01", "2026-06-15", "2026-12-31"]) {
      expect(toDateKey(dateKeyToOccurredAt(key, now))).toBe(key);
    }
  });

  it("'hoje' segue o fuso de São Paulo perto da meia-noite UTC", () => {
    const lateNight = new Date("2026-12-11T02:30:00Z"); // 23:30 de 10/12 em SP
    expect(dateKeyToOccurredAt("2026-12-10", lateNight)).toEqual(lateNight);
  });

  it("rejeita data inválida", () => {
    expect(() => dateKeyToOccurredAt("2026-02-30", now)).toThrow(RangeError);
  });
});

describe("formatRelativeDay", () => {
  const now = new Date("2026-12-11T13:00:00Z");

  it("mostra Hoje e Ontem", () => {
    expect(formatRelativeDay(new Date("2026-12-11T02:59:00Z"), now)).toBe(
      "Ontem",
    );
    expect(formatRelativeDay(new Date("2026-12-11T03:00:00Z"), now)).toBe(
      "Hoje",
    );
  });

  it("mostra dia e mês no mesmo ano", () => {
    expect(formatRelativeDay(new Date("2026-03-05T15:00:00Z"), now)).toBe(
      "5 de mar",
    );
  });

  it("inclui o ano em outro ano", () => {
    expect(formatRelativeDay(new Date("2025-12-05T15:00:00Z"), now)).toBe(
      "5 de dez de 2025",
    );
  });
});

describe("formatRelativeDateTime", () => {
  const now = new Date("2026-12-11T13:00:00Z"); // 10:00 de 11/12 em SP

  it("mostra a hora de São Paulo junto do dia relativo", () => {
    expect(formatRelativeDateTime(new Date("2026-12-11T17:30:00Z"), now)).toBe(
      "Hoje às 14:30",
    );
    expect(formatRelativeDateTime(new Date("2026-12-10T12:05:00Z"), now)).toBe(
      "Ontem às 09:05",
    );
  });

  it("usa o dia de São Paulo na virada do dia em UTC", () => {
    // 02:59 UTC do dia 11 = 23:59 do dia 10 em São Paulo.
    expect(formatRelativeDateTime(new Date("2026-12-11T02:59:00Z"), now)).toBe(
      "Ontem às 23:59",
    );
  });

  it("mostra dia e mês em dias mais antigos", () => {
    expect(formatRelativeDateTime(new Date("2026-03-05T21:00:00Z"), now)).toBe(
      "5 de mar às 18:00",
    );
    expect(formatRelativeDateTime(new Date("2025-12-05T15:00:00Z"), now)).toBe(
      "5 de dez de 2025 às 12:00",
    );
  });
});

describe("formatDateKey", () => {
  it("escreve o dia curto, com o dia da semana", () => {
    expect(formatDateKey("2026-12-10")).toBe("qui, 10/12/2026");
  });
});

describe("getPeriodRange", () => {
  it("dia é o próprio dia", () => {
    expect(getPeriodRange("day", "2026-12-10")).toEqual({
      startKey: "2026-12-10",
      endKey: "2026-12-10",
    });
  });

  it.each([
    ["2026-12-07", "segunda"],
    ["2026-12-10", "quinta"],
    ["2026-12-12", "sábado"],
    ["2026-12-13", "domingo"],
  ])("semana de %s (%s) vai de segunda a domingo", (ref) => {
    expect(getPeriodRange("week", ref)).toEqual({
      startKey: "2026-12-07",
      endKey: "2026-12-13",
    });
  });

  it("semana que atravessa a virada do mês", () => {
    expect(getPeriodRange("week", "2026-10-01")).toEqual({
      startKey: "2026-09-28",
      endKey: "2026-10-04",
    });
  });

  it("semana que atravessa a virada do ano", () => {
    expect(getPeriodRange("week", "2027-01-01")).toEqual({
      startKey: "2026-12-28",
      endKey: "2027-01-03",
    });
    expect(getPeriodRange("week", "2026-12-31")).toEqual({
      startKey: "2026-12-28",
      endKey: "2027-01-03",
    });
  });

  it("mês vai do dia 1 ao último dia", () => {
    expect(getPeriodRange("month", "2026-12-10")).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-31",
    });
    expect(getPeriodRange("month", "2026-04-30")).toEqual({
      startKey: "2026-04-01",
      endKey: "2026-04-30",
    });
  });

  it("fevereiro tem 28 dias, ou 29 no ano bissexto", () => {
    expect(getPeriodRange("month", "2026-02-15").endKey).toBe("2026-02-28");
    expect(getPeriodRange("month", "2028-02-15").endKey).toBe("2028-02-29");
  });

  it("ano vai de 1º de janeiro a 31 de dezembro", () => {
    expect(getPeriodRange("year", "2026-06-15")).toEqual({
      startKey: "2026-01-01",
      endKey: "2026-12-31",
    });
  });

  it("rejeita data inválida", () => {
    expect(() => getPeriodRange("month", "2026-02-30")).toThrow(RangeError);
  });
});

describe("shiftPeriod", () => {
  it("anda um dia, virando o mês e o ano", () => {
    expect(shiftPeriod("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftPeriod("day", "2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftPeriod("day", "2028-03-01", -1)).toBe("2028-02-29");
  });

  it("anda uma semana e devolve a segunda-feira", () => {
    expect(shiftPeriod("week", "2026-12-10", 1)).toBe("2026-12-14");
    expect(shiftPeriod("week", "2026-12-10", -1)).toBe("2026-11-30");
    expect(shiftPeriod("week", "2026-12-31", 1)).toBe("2027-01-04");
  });

  it("anda um mês sem pular fevereiro", () => {
    expect(shiftPeriod("month", "2026-01-31", 1)).toBe("2026-02-01");
    expect(shiftPeriod("month", "2026-03-31", -1)).toBe("2026-02-01");
    expect(shiftPeriod("month", "2026-12-10", 1)).toBe("2027-01-01");
    expect(shiftPeriod("month", "2027-01-10", -1)).toBe("2026-12-01");
  });

  it("anda um ano", () => {
    expect(shiftPeriod("year", "2028-02-29", 1)).toBe("2029-01-01");
    expect(shiftPeriod("year", "2026-06-15", -1)).toBe("2025-01-01");
  });
});

describe("intervalo personalizado", () => {
  it("desinverte pontas trocadas", () => {
    expect(getCustomRange("2026-12-10", "2026-12-01")).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-10",
    });
  });

  it("rejeita data inválida", () => {
    expect(() => getCustomRange("2026-12-01", "2026-02-30")).toThrow(
      RangeError,
    );
  });

  it("conta os dias com as duas pontas", () => {
    expect(
      rangeLengthInDays({ startKey: "2026-12-01", endKey: "2026-12-10" }),
    ).toBe(10);
    expect(
      rangeLengthInDays({ startKey: "2026-12-10", endKey: "2026-12-10" }),
    ).toBe(1);
    expect(
      rangeLengthInDays({ startKey: "2028-02-01", endKey: "2028-03-01" }),
    ).toBe(30);
  });

  it("as setas deslocam pelo mesmo número de dias", () => {
    const range = { startKey: "2026-12-01", endKey: "2026-12-10" };
    expect(shiftRange(range, 1)).toEqual({
      startKey: "2026-12-11",
      endKey: "2026-12-20",
    });
    expect(shiftRange(range, -1)).toEqual({
      startKey: "2026-11-21",
      endKey: "2026-11-30",
    });
  });

  it("desloca atravessando a virada do ano", () => {
    expect(
      shiftRange({ startKey: "2026-12-25", endKey: "2026-12-31" }, 1),
    ).toEqual({ startKey: "2027-01-01", endKey: "2027-01-07" });
  });
});

describe("addDaysToKey / isDateKeyInRange", () => {
  it("soma dias virando o mês", () => {
    expect(addDaysToKey("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDaysToKey("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("inclui as duas pontas", () => {
    const range = { startKey: "2026-12-01", endKey: "2026-12-31" };
    expect(isDateKeyInRange("2026-12-01", range)).toBe(true);
    expect(isDateKeyInRange("2026-12-31", range)).toBe(true);
    expect(isDateKeyInRange("2027-01-01", range)).toBe(false);
    expect(isDateKeyInRange("2026-11-30", range)).toBe(false);
  });
});

describe("rangeToInstants", () => {
  it("vai das 00:00 de São Paulo até as 00:00 do dia seguinte ao último", () => {
    const { start, end } = rangeToInstants({
      startKey: "2026-12-01",
      endKey: "2026-12-31",
    });
    expect(start.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-01T03:00:00.000Z");
  });

  it("um lançamento às 23:30 de São Paulo fica no dia certo", () => {
    const { start, end } = rangeToInstants(getPeriodRange("day", "2026-12-10"));
    const lateNight = new Date("2026-12-11T02:30:00Z"); // 23:30 de 10/12 em SP
    expect(lateNight >= start && lateNight < end).toBe(true);
  });
});

describe("formatDayHeading", () => {
  const now = new Date("2026-12-11T13:00:00Z");

  it("mostra Hoje e Ontem", () => {
    expect(formatDayHeading("2026-12-11", now)).toBe("Hoje");
    expect(formatDayHeading("2026-12-10", now)).toBe("Ontem");
  });

  it("mostra o dia da semana, sem pontos", () => {
    expect(formatDayHeading("2026-12-09", now)).toBe("qua, 9 de dez");
    expect(formatDayHeading("2026-12-06", now)).toBe("dom, 6 de dez");
  });

  it("inclui o ano em outro ano", () => {
    expect(formatDayHeading("2025-12-10", now)).toBe("qua, 10 de dez de 2025");
  });
});

describe("formatRangeLabel", () => {
  const now = new Date("2026-12-11T13:00:00Z");

  it("no mesmo mês, não repete o mês", () => {
    expect(
      formatRangeLabel({ startKey: "2026-12-07", endKey: "2026-12-13" }, now),
    ).toBe("7 a 13 de dez");
  });

  it("entre meses do mesmo ano", () => {
    expect(
      formatRangeLabel({ startKey: "2026-09-28", endKey: "2026-10-04" }, now),
    ).toBe("28 de set a 4 de out");
  });

  it("entre anos, mostra os dois", () => {
    expect(
      formatRangeLabel({ startKey: "2026-12-28", endKey: "2027-01-03" }, now),
    ).toBe("28 de dez de 2026 a 3 de jan de 2027");
  });

  it("em outro ano, mostra o ano", () => {
    expect(
      formatRangeLabel({ startKey: "2025-03-01", endKey: "2025-03-10" }, now),
    ).toBe("1 a 10 de mar de 2025");
  });

  it("um dia só", () => {
    expect(
      formatRangeLabel({ startKey: "2026-12-05", endKey: "2026-12-05" }, now),
    ).toBe("5 de dez");
  });
});

describe("formatPeriodLabel", () => {
  const now = new Date("2026-12-11T13:00:00Z");

  it("dia", () => {
    expect(formatPeriodLabel("day", "2026-12-11", now)).toBe("Hoje");
    expect(formatPeriodLabel("day", "2026-12-01", now)).toBe("ter, 1 de dez");
  });

  it("semana", () => {
    expect(formatPeriodLabel("week", "2026-12-11", now)).toBe("7 a 13 de dez");
  });

  it("mês, com inicial maiúscula", () => {
    expect(formatPeriodLabel("month", "2026-12-11", now)).toBe(
      "Dezembro de 2026",
    );
    expect(formatPeriodLabel("month", "2026-03-31", now)).toBe("Março de 2026");
  });

  it("ano", () => {
    expect(formatPeriodLabel("year", "2026-12-11", now)).toBe("2026");
  });
});

describe("addMonthsToKey", () => {
  it("soma meses mantendo o dia", () => {
    expect(addMonthsToKey("2026-01-10", 1)).toBe("2026-02-10");
    expect(addMonthsToKey("2026-11-10", 2)).toBe("2027-01-10");
  });

  it("dia 31 em mês curto cai no último dia", () => {
    expect(addMonthsToKey("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonthsToKey("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonthsToKey("2026-01-31", 3)).toBe("2026-04-30");
  });

  it("subtrai meses", () => {
    expect(addMonthsToKey("2026-03-31", -1)).toBe("2026-02-28");
  });
});

describe("addYearsToKey", () => {
  it("29/02 em ano não bissexto vira 28/02", () => {
    expect(addYearsToKey("2028-02-29", 1)).toBe("2029-02-28");
    expect(addYearsToKey("2028-02-29", 4)).toBe("2032-02-29");
  });
});

describe("dateKeyToNoon", () => {
  it("é 12:00 de São Paulo (15:00 UTC)", () => {
    expect(dateKeyToNoon("2026-12-10").toISOString()).toBe(
      "2026-12-10T15:00:00.000Z",
    );
  });
});

describe("formatMonthShort", () => {
  it("mês abreviado em pt-BR", () => {
    expect(formatMonthShort("2026-03-10")).toBe("mar");
    expect(formatMonthShort("2026-12-31")).toBe("dez");
  });

  it("com o ano em dois dígitos", () => {
    expect(formatMonthShort("2027-01-01", true)).toBe("jan/27");
  });
});

describe("formatMonthYearShort", () => {
  it("mês abreviado em pt-BR e ano", () => {
    expect(formatMonthYearShort("2026-03-10")).toBe("mar/2026");
    expect(formatMonthYearShort("2026-12-01")).toBe("dez/2026");
  });
});

describe("formatDayMonthNumeric", () => {
  it("dia e mês, com ano opcional", () => {
    expect(formatDayMonthNumeric("2026-03-05")).toBe("05/03");
    expect(formatDayMonthNumeric("2026-03-05", true)).toBe("05/03/2026");
  });
});

describe("daysLeftInMonth", () => {
  it("conta o próprio dia", () => {
    expect(daysLeftInMonth("2026-12-17")).toBe(15);
    expect(daysLeftInMonth("2026-12-01")).toBe(31);
  });

  it("no último dia do mês, divide por 1", () => {
    expect(daysLeftInMonth("2026-12-31")).toBe(1);
    expect(daysLeftInMonth("2026-11-30")).toBe(1);
  });

  it("respeita fevereiro e o ano bissexto", () => {
    expect(daysLeftInMonth("2026-02-28")).toBe(1);
    expect(daysLeftInMonth("2028-02-28")).toBe(2);
    expect(daysLeftInMonth("2028-02-01")).toBe(29);
  });
});

describe("monthToDateRange", () => {
  it("vai do dia 1 até o próprio dia", () => {
    expect(monthToDateRange("2026-12-10")).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-10",
    });
  });

  it("no dia 1, é um dia só", () => {
    expect(monthToDateRange("2026-12-01")).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-01",
    });
  });
});

describe("samePeriodLastMonth", () => {
  it("do dia 1 até o mesmo dia do mês anterior", () => {
    expect(samePeriodLastMonth("2026-12-10")).toEqual({
      startKey: "2026-11-01",
      endKey: "2026-11-10",
    });
  });

  it("em janeiro, volta para dezembro do ano anterior", () => {
    expect(samePeriodLastMonth("2027-01-15")).toEqual({
      startKey: "2026-12-01",
      endKey: "2026-12-15",
    });
  });

  it("dias 29 a 31 param no último dia de um mês anterior mais curto", () => {
    expect(samePeriodLastMonth("2026-03-31")).toEqual({
      startKey: "2026-02-01",
      endKey: "2026-02-28",
    });
    expect(samePeriodLastMonth("2026-03-29")).toEqual({
      startKey: "2026-02-01",
      endKey: "2026-02-28",
    });
    expect(samePeriodLastMonth("2026-05-31")).toEqual({
      startKey: "2026-04-01",
      endKey: "2026-04-30",
    });
  });

  it("em ano bissexto, fevereiro vai até o dia 29", () => {
    expect(samePeriodLastMonth("2028-03-30")).toEqual({
      startKey: "2028-02-01",
      endKey: "2028-02-29",
    });
  });

  it("mês anterior mais longo não passa do mesmo dia", () => {
    expect(samePeriodLastMonth("2026-04-30")).toEqual({
      startKey: "2026-03-01",
      endKey: "2026-03-30",
    });
  });
});

describe("formatShortDay", () => {
  const now = new Date("2026-12-11T13:00:00Z");

  it("dia e mês abreviado", () => {
    expect(formatShortDay("2026-11-10", now)).toBe("10 de nov");
  });

  it("em outro ano, mostra o ano", () => {
    expect(formatShortDay("2025-12-10", now)).toBe("10 de dez de 2025");
  });
});

describe("formatLongDay", () => {
  it("dia da semana, dia e mês por extenso", () => {
    expect(formatLongDay("2026-12-09")).toBe("quarta-feira, 9 de dezembro");
    expect(formatLongDay("2026-03-01")).toBe("domingo, 1 de março");
  });
});
