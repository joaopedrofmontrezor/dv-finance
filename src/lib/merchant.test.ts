import { describe, expect, it } from "vitest";

import { DEFAULT_CATEGORIES } from "@/features/categories/defaults";
import { normalizeMerchant } from "@/lib/merchant";

const NBSP = " ";

describe("normalizeMerchant", () => {
  // Exemplos do SPEC §5.3 e casos extras.
  it.each<[string, string, string | null]>([
    ["PADARIA SÃO JOSÉ LTDA", "padaria sao jose", null],
    ["PAG*PadariaSaoJose", "padariasaojose", null],
    ["Drogaria São Paulo S.A.", "drogaria sao paulo", null],
    ["IFD*Restaurante Bom Prato", "restaurante bom prato", "food"],
    ["ME GUSTA BURGER", "me gusta burger", null],
    // prefixos
    ["IFOOD*Pizzaria Napoli", "pizzaria napoli", "food"],
    ["ifd * Lanchonete", "lanchonete", "food"],
    ["MP *LOJA DO ZE", "loja do ze", null],
    ["MERCPAGO*MERCADOLIVRE", "mercadolivre", null],
    ["SUMUP*CAFE DA ESQUINA", "cafe da esquina", null],
    ["PG *POSTO SHELL", "posto shell", null],
    ["PICPAY*BARBEARIA", "barbearia", null],
    ["PAYPAL *SPOTIFY", "spotify", null],
    ["PP*NETFLIX", "netflix", null],
    ["EBN*STEAM", "steam", null],
    ["PAG*IFD*Hamburgueria", "hamburgueria", "food"],
    ["  PAG*Padaria", "padaria", null],
    ["XYZ*Loja", "xyz loja", null],
    ["PAG Padaria", "pag padaria", null],
    ["PAGODE BAR", "pagode bar", null],
    ["Padaria PAG*Centro", "padaria pag centro", null],
    // sufixos societários
    ["Padaria Pão Quente ME", "padaria pao quente", null],
    ["Loja Exemplo EPP", "loja exemplo", null],
    ["Comercio Silva EIRELI", "comercio silva", null],
    ["Drogaria Central SA", "drogaria central", null],
    ["Drogaria Central S/A", "drogaria central", null],
    ["Mercado Bom Preço Ltda.", "mercado bom preco", null],
    ["Padaria X LTDA - ME", "padaria x", null],
    ["CASA ME", "casa", null],
    ["LTDA", "ltda", null],
    ["ME", "me", null],
    ["Mesa Posta", "mesa posta", null],
    ["Ltda Store", "ltda store", null],
    ["Casa Sabor", "casa sabor", null],
    // acentos, pontuação e espaços
    ["AÇAÍ DA PRAÇA", "acai da praca", null],
    ["Pão de Açúcar", "pao de acucar", null],
    ["C&A", "c a", null],
    ["APPLE.COM/BILL", "apple com bill", null],
    ["Mc Donald's", "mc donald s", null],
    [`Padaria${NBSP}São${NBSP}José`, "padaria sao jose", null],
    ["  Padaria    Central  ", "padaria central", null],
    ["Posto 99", "posto 99", null],
    // vazio
    ["", "", null],
    ["   ", "", null],
    ["***", "", null],
    ["PAG*", "", null],
  ])("%j → %j (dica %j)", (raw, name, categoryHint) => {
    expect(normalizeMerchant(raw)).toEqual({ name, categoryHint });
  });

  it("dicas de categoria apontam para categorias padrão de saída", () => {
    const expenseKeys = new Set<string>(
      DEFAULT_CATEGORIES.filter((c) => c.type === "expense").map((c) => c.key),
    );
    for (const raw of ["IFD*X", "IFOOD*X"]) {
      const { categoryHint } = normalizeMerchant(raw);
      expect(categoryHint).not.toBeNull();
      expect(expenseKeys.has(categoryHint!)).toBe(true);
    }
  });

  it("é idempotente", () => {
    for (const raw of ["PADARIA SÃO JOSÉ LTDA", "IFD*Restaurante", "C&A"]) {
      const once = normalizeMerchant(raw).name;
      expect(normalizeMerchant(once).name).toBe(once);
    }
  });
});
