// Folha de categorias do Ano: contas, selos e textos que podem dar número errado.
import { describe, expect, it } from "vitest";
import { categoryIcon } from "../src/app/categoryIcons";
import type { YearCategory, YearMonth, YearView } from "../src/views/Ano/model";
import { monthsTotals } from "../src/views/Ano/model";
import {
  averageText, balance, hasSpending, installmentsText, ledgerLink, leftOut, markHeight, missingText, rhythm, sheetHeadline, sheetSubline, terrain, yearBalance,
} from "../src/views/Ano/ritmos";
import { ANO } from "../e2e/ano-data";

const NAMES: Record<number, string> = { 1: "Mercado", 2: "Viagens", 3: "Sofá", 4: "Roupas" };

/** Um ano até `values.length` meses: cada mês é {categoria: centavos}; 0 é "A identificar". `null` é mês sem lançamento. */
function year(values: (Record<number, number> | null)[], extra: Partial<YearView> = {}, months: Record<number, Partial<YearMonth>> = {}): YearView {
  const sums = new Map<number, number>();
  const list = Array.from({ length: 12 }, (_, i): YearMonth => {
    const base = { month: `2026-${String(i + 1).padStart(2, "0")}`, pending_count: 0, spending: "registrado" as const };
    const spent = values[i];
    if (!spent) return { ...base, state: i < values.length ? "sem_dado" : "futuro", entradas_cents: null, saidas_cents: null, sobra_cents: null, categories: [], ...months[i] };
    const categories = Object.entries(spent).map(([id, cents]): YearCategory => {
      sums.set(Number(id), (sums.get(Number(id)) ?? 0) + cents);
      return { category_id: Number(id) || null, name: NAMES[Number(id)] ?? (Number(id) ? `Categoria ${id}` : null), saidas_cents: cents };
    });
    const total = categories.reduce((sum, item) => sum + item.saidas_cents, 0);
    return { ...base, state: "fechado", entradas_cents: 500_000, saidas_cents: total, sobra_cents: 500_000 - total, categories, ...months[i] };
  });
  const categories = [...sums].sort((a, b) => b[1] - a[1])
    .map(([id, cents]) => ({ category_id: id || null, name: NAMES[id] ?? (id ? `Categoria ${id}` : null), saidas_cents: cents }));
  const last = String(values.length).padStart(2, "0");
  return { ...ANO, today: `2026-${last}-20`, through: values.length ? `2026-${last}-20` : null, months: list, categories, details: [], events: [], ...extra };
}
const row = (view: YearView, name: string) => [...rhythm(view).rows, ...rhythm(view).others].find((item) => item.name === name)!;

describe("linhas", () => {
  it("oito maiores, A identificar fora das oito, e a soma fecha com os meses e o total", () => {
    const { rows, others, total } = rhythm(ANO);
    expect(rows).toHaveLength(8);
    expect(others).toHaveLength(3);
    expect([...rows, ...others].reduce((sum, item) => sum + item.total, 0)).toBe(total);
    expect(total).toBe(monthsTotals(ANO).saidas);

    const many = year([Object.fromEntries(Array.from({ length: 12 }, (_, id) => [id, 1000 * (id + 1)]))]);
    const split = rhythm(many);
    expect(split.rows.map((item) => item.id)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, null]);
    expect(split.rows.at(-1)!.name).toBe("A identificar");
    expect(split.others).toHaveLength(3);
    expect([...split.rows, ...split.others].reduce((sum, item) => sum + item.total, 0)).toBe(split.total);
  });

  it("média só dos meses com gasto; um mês só diz qual", () => {
    const view = year([{ 1: 100, 2: 50_000 }, { 1: 300 }, {}, { 1: 500 }]);
    expect(row(view, "Mercado")).toMatchObject({ total: 900, average: 300 });
    expect(averageText({ ...row(view, "Mercado"), average: 62_000 })).toBe("média R$ 620 em 3 meses");
    expect(averageText(row(view, "Viagens"))).toBe("só em janeiro");
  });

  it("estorno maior que a compra vira marca própria e não conta como mês com gasto", () => {
    const view = year([{ 4: 30_000 }, { 4: -8_000 }, { 1: 100 }]);
    const item = row(view, "Roupas");
    expect(item.total).toBe(22_000);
    expect(item.marks.slice(0, 4).map((mark) => mark.kind)).toEqual(["gasto", "devolvido", "vazio", "futuro"]);
    expect(item.active).toEqual(["2026-01"]);
  });

  it("marca de parcela vem dos meses em que ela pesa mais", () => {
    const details = [{ category_id: 3, installment_months: ["2026-02"], mostly_installments: true, places: [] }];
    const item = row(year([{ 1: 1 }, { 3: 900, 1: 1 }, { 1: 1, 3: 100 }], { details }), "Sofá");
    expect(item.marks.slice(0, 3).map((mark) => mark.kind)).toEqual(["vazio", "parcela", "gasto"]);
    expect(item.seal).toEqual({ kind: "parcelado", text: "parcelas em 2 de 3 meses" });
  });

  it("a marca cresce com o valor e nunca some", () => {
    expect([1, 25, 100].map((cents) => markHeight(cents, 100))).toEqual([7, 21, 38]);
  });
});

describe("selo", () => {
  it("todo mês ignora mês sem dado, mês sem os gastos e o mês em andamento", () => {
    const view = year([{ 1: 1 }, null, { 1: 1 }, {}, { 1: 1 }, { 2: 1 }], {}, { 3: { spending: "faltando", saidas_cents: 0, sobra_cents: null } });
    expect(row(view, "Mercado").seal).toEqual({ kind: "todo_mes", text: "todo mês" });
    expect(row(view, "Mercado").marks.map((mark) => mark.kind).slice(0, 6)).toEqual(["gasto", "sem_dado", "gasto", "sem_dado", "gasto", "vazio"]);
    expect(row(view, "Viagens").seal).toEqual({ kind: "alguns", text: "1 de 4 meses" });
  });
  it("faltar num mês que já passou tira o todo mês", () => {
    expect(row(year([{ 1: 1 }, { 2: 1 }, { 1: 1 }, { 1: 1 }]), "Mercado").seal?.text).toBe("3 de 4 meses");
  });
  it("com menos de 3 meses não há selo; gasto sem categoria nunca é todo mês", () => {
    expect(row(year([{ 1: 1 }, { 1: 1 }]), "Mercado").seal).toBeNull();
    const view = year([{ 0: 5 }, { 0: 5 }, { 0: 5 }]);
    expect(row(view, "A identificar").seal?.text).toBe("3 de 3 meses");
    expect(rhythm(view).everyMonth).toEqual([]);
  });
});

describe("manchete", () => {
  const both = year([{ 1: 60_000 }, { 1: 60_000, 2: 300_000 }, { 1: 60_000 }]);
  it("junta o que pesou num mês e o que aparece sempre", () => {
    expect(sheetHeadline(both)).toBe("Viagens pesou em fevereiro; Mercado, todo mês.");
    expect(sheetSubline(both)).toEqual([["R$ 1.800", "dos R$ 4.800 foram em categorias de todo mês."]]);
  });
  it("compra pequena de um mês só não vira destaque", () => {
    expect(sheetHeadline(year([{ 1: 60_000 }, { 1: 60_000, 2: 5_000 }, { 1: 60_000 }]))).toBe("Mercado aparece todo mês.");
  });
  it("com categoria que terminou o ano negativa, não compara a parte com o total", () => {
    // 3.000 de Mercado, 4.000 de Sofá e 3.000 devolvidos em Roupas: o total não contém a parte.
    const refund = year([{ 1: 100_000, 3: 400_000, 4: -300_000 }, { 1: 100_000 }, { 1: 100_000 }]);
    expect(sheetSubline(refund)).toEqual([["R$ 4.000", "saíram em 3 meses."]]);
    // A própria categoria de todo mês pode ficar negativa.
    const negative = year([{ 1: 10_000, 3: 901_000 }, { 1: 10_000 }, { 1: 10_000 }, { 1: -50_000 }]);
    expect(sheetSubline(negative)).toEqual([["R$ 8.810", "saíram em 4 meses."]]);
  });
  it("parte maior que o total, por devolução em outra categoria, não vira comparação", () => {
    const view = year([{ 1: 100_000, 4: -250_000 }, { 1: 100_000 }, { 1: 100_000 }]);
    expect(sheetSubline(view)).toEqual([["R$ 500", "saíram em 3 meses."]]);
  });
  it("mês que terminou em devolução não tem destaque", () => {
    expect(sheetHeadline(year([{ 1: 60_000 }, { 1: 60_000, 2: 5_000, 4: -90_000 }, { 1: 60_000 }]))).toBe("Mercado aparece todo mês.");
  });
  it("categoria arquivada e nova com o mesmo nome não se repetem", () => {
    const rename = (item: YearCategory) => ({ ...item, name: item.category_id === 2 ? "Mercado" : item.name });
    const twin = { ...both, categories: both.categories.map(rename) };
    expect(sheetHeadline(twin)).toBe("Mercado pesou em fevereiro.");
  });
  it("sem repetição, poucos meses, sem categoria, só entradas e vazio", () => {
    expect(sheetHeadline(year([{ 1: 60_000 }, { 1: 1, 2: 300_000 }]))).toBe("Viagens foi o maior gasto de 2026 até agora.");
    expect(sheetHeadline(year([{ 0: 100 }]))).toBe("Os gastos de 2026 ainda não têm categoria.");
    expect(sheetHeadline(year([{}]))).toBe("Nenhuma saída revisada em 2026 ainda.");
    expect(sheetHeadline(year([null]))).toBe("Nenhum lançamento em 2026 ainda.");
    expect(sheetHeadline(year([]))).toBe("2026 ainda não começou.");
  });
});

describe("sobra", () => {
  it("diz sobrou ou faltou em texto, sem sinal", () => {
    const [month] = year([{ 1: 1 }]).months;
    expect(balance({ ...month, sobra_cents: 100 })).toEqual({ label: "sobrou", cents: 100 });
    expect(balance({ ...month, sobra_cents: -100, state: "importado" })).toEqual({ label: "até agora, faltou", cents: 100 });
    expect(balance({ ...month, sobra_cents: 0 })).toEqual({ label: "entrou o mesmo que saiu", cents: 0 });
  });
  it("mês sem os gastos fica fora da sobra do ano, e o texto diz qual", () => {
    const missing = { spending: "faltando" as const, saidas_cents: 0, sobra_cents: null };
    expect(yearBalance(year([{ 1: 400_000 }, {}, { 1: 400_000 }], {}, { 1: missing }))).toBe("Sobraram R$ 2.000 no ano, sem contar fevereiro");
    expect(yearBalance(year([{ 1: 700_000 }]))).toBe("Faltaram R$ 2.000 no ano");
    expect(yearBalance(year([{}], {}, { 0: missing }))).toBeNull();
  });
});

describe("mês sem os gastos", () => {
  const missing = { spending: "faltando" as const, sobra_cents: null };
  it("só com estorno, mostra o valor e continua fora da sobra", () => {
    const view = year([{ 1: 100_000 }, { 4: -8_000 }], {}, { 1: missing });
    expect(hasSpending(view.months[1])).toBe(true);
    expect(terrain(view).y[1]).toBe(230);
    expect(leftOut(view)).toEqual(["2026-02"]);
    expect(missingText(view.months[1], view.today)).toBe("Nenhum gasto ainda");
    expect(rhythm(view).months).toBe(1);
  });
  it("diz o que falta só quando houve entrada, e muda no mês em andamento", () => {
    const view = year([{}, {}, { 1: 1 }], {}, { 0: missing, 1: { ...missing, entradas_cents: 0 } });
    expect(missingText(view.months[0], view.today)).toBe("Faltam os gastos do mês");
    expect(missingText(view.months[0], "2026-01-20")).toBe("Nenhum gasto ainda");
    // Só transferências: nada a cobrar, e a sobra do ano não muda por causa dele.
    expect(missingText(view.months[1], view.today)).toBeNull();
    expect(leftOut(view)).toEqual(["2026-01"]);
    expect(missingText({ ...view.months[1], spending: "a_revisar" }, view.today)).toBe("Gastos por revisar");
  });
});

describe("terreno", () => {
  it("entradas variam por mês, somem sem entrada, e o excesso só conta onde há entrada", () => {
    const view = year([{ 1: 400_000 }, { 1: 600_000 }, { 1: 900_000 }], {}, { 0: { entradas_cents: 300_000 }, 1: { entradas_cents: 800_000 }, 2: { entradas_cents: 0 } });
    const shape = terrain(view);
    expect(shape.over).toEqual(["2026-01"]);
    expect(shape.income).toMatch(/^M0 /);
    // A linha das entradas termina em fevereiro (2 de 12 colunas).
    expect(shape.income).toMatch(/ L200 \S+$/);
    expect(shape.y[1]).not.toBe(shape.y[0]);
    expect(shape.peak).toBe(2);
  });
  it("mês sem dado interrompe a linha em vez de cair a zero", () => {
    const shape = terrain(year([{ 1: 100 }, null, { 1: 100 }]));
    expect(shape.line.match(/M/g)).toHaveLength(2);
    expect(shape.y[1]).toBeNull();
  });
  it("ano sem gasto não desenha terreno nem NaN", () => {
    const shape = terrain(year([{}], {}, { 0: { entradas_cents: 0, saidas_cents: 0, sobra_cents: 0 } }));
    expect(JSON.stringify(shape)).not.toContain("NaN");
    expect(shape.peak).toBe(-1);
  });
});

describe("rodapé e caminhos", () => {
  it("parcelas caem, acabam ou seguem", () => {
    const item = { month: "2026-11", amount_cents: 210_000, rise_month: null, rise_cents: null, drop_month: "2027-01", drop_cents: 140_000 };
    expect(installmentsText(item).join("")).toBe("As parcelas caem de R$ 2.100 em novembro para R$ 1.400 em janeiro de 2027.");
    expect(installmentsText({ ...item, drop_month: "2026-12", drop_cents: 0 }).join("")).toBe("As parcelas somam R$ 2.100 em novembro e acabam em dezembro.");
    expect(installmentsText({ ...item, drop_month: null, drop_cents: null }).join("")).toBe("As parcelas somam R$ 2.100 em novembro.");
  });
  it("parcelas que sobem antes de cair dizem a alta", () => {
    const item = { month: "2026-11", amount_cents: 100_000, rise_month: "2026-12", rise_cents: 200_000, drop_month: "2027-01", drop_cents: 80_000 };
    expect(installmentsText(item).join("")).toBe("As parcelas sobem de R$ 1.000 em novembro para R$ 2.000 em dezembro e caem para R$ 800 em janeiro de 2027.");
    expect(installmentsText({ ...item, drop_cents: 0 }).join("")).toBe("As parcelas sobem de R$ 1.000 em novembro para R$ 2.000 em dezembro e acabam em janeiro de 2027.");
    expect(installmentsText({ ...item, drop_month: null, drop_cents: null }).join("")).toBe("As parcelas sobem de R$ 1.000 em novembro para R$ 2.000 em dezembro.");
    // Os valores em destaque ficam nas posições ímpares.
    expect(installmentsText(item).filter((_, i) => i % 2)).toEqual(["R$ 1.000", "R$ 2.000", "R$ 800"]);
  });
  it("lançamentos do mês e da categoria", () => {
    expect(ledgerLink("2026-07", 5)).toBe("/dinheiro/lancamentos?mes=2026-07&estado=revisados&categoria=5");
    expect(ledgerLink("2026-07", null)).toBe("/dinheiro/lancamentos?mes=2026-07&estado=revisados");
  });
});

describe("ícone da categoria", () => {
  it.each([
    ["Viagens", "categoria-viagens"], ["Roupas e acessórios", "categoria-roupas"], ["Compras diversas", "categoria-compras"],
    ["IA e software", "categoria-software"], ["Internet e celular", "categoria-internet"], ["Casa e manutenção", "categoria-casa-manutencao"],
    ["Saúde", "categoria-saude"], ["Farmácia", "categoria-saude"], ["IOF", "categoria-taxas"], ["Supermercado", "categoria-mercado"],
    ["Móveis", "categoria-casa-manutencao"], ["Imóveis", "categoria-moradia"], ["Automóveis", "categoria-transporte"], ["Cursos", "categoria-educacao"],
    ["Recursos", "i-etiqueta"], ["Renda extra", "i-entrada"], ["Merenda", "i-etiqueta"], ["Mercado Livre", "categoria-compras"],
    ["Feira de livros", "categoria-educacao"], ["Feira", "categoria-mercado"], ["Corridas de app", "categoria-transporte"], ["Corrida", "categoria-esportes"],
    ["Vaquinha da turma", "i-etiqueta"], ["Diárias", "i-etiqueta"], [null, "categoria-identificar"],
  ])("%s", (name, icon) => expect(categoryIcon(name)).toBe(icon));
});
