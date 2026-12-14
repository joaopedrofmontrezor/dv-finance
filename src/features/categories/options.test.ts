import { describe, expect, it } from "vitest";

import { groupFilterOptions, splitArchived } from "./options";

const archivedAt = new Date("2026-12-01T12:00:00Z");

const list = [
  { type: "expense", name: "Transporte", key: "transport", archivedAt: null },
  { type: "expense", name: "Outros", key: "other_expense", archivedAt: null },
  { type: "expense", name: "Academia", key: null, archivedAt: null },
  { type: "expense", name: "Viagem", key: "travel", archivedAt },
  { type: "income", name: "Salário", key: "salary", archivedAt: null },
  { type: "income", name: "Freelance", key: "freelance", archivedAt },
  { type: "expense", name: "Bar", key: null, archivedAt },
] as const;

const names = (items: readonly { name: string }[]) =>
  items.map((item) => item.name);

describe("splitArchived", () => {
  it("separa ativas e arquivadas, cada uma na ordem de exibição", () => {
    const { active, archived } = splitArchived(list);
    expect(names(active)).toEqual([
      "Academia",
      "Salário",
      "Transporte",
      "Outros",
    ]);
    expect(names(archived)).toEqual(["Bar", "Freelance", "Viagem"]);
  });

  it("lista vazia", () => {
    expect(splitArchived([])).toEqual({ active: [], archived: [] });
  });
});

describe("groupFilterOptions", () => {
  it("ativas por tipo e arquivadas de todos os tipos à parte", () => {
    const groups = groupFilterOptions(list);
    expect(names(groups.expense)).toEqual(["Academia", "Transporte", "Outros"]);
    expect(names(groups.income)).toEqual(["Salário"]);
    expect(names(groups.archived)).toEqual(["Bar", "Freelance", "Viagem"]);
  });
});
