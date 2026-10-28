import { describe, expect, it } from "vitest";
import {
  areaLabels, dayLevel, headline, moneyHighlights, moneyRound, moneyStacks, monthsTotals, nextStep, roomSource, seasonOf,
  shelfCounts, shelfMonthLine, subline, type YearView,
} from "../src/views/Ano/model";
import { ANO } from "../e2e/ano-data";

const view: YearView = ANO;

describe("manchetes do Ano (V§6 6.4; DD revisão 10)", () => {
  it("Meses: livros pelas salas e guardado no ano, depois os dias que faltam", () => {
    expect(headline(view, "meses")).toBe("19 livros lidos e R$ 12.370 guardados em 2026. Faltam 68 dias.");
    expect(subline(view, "meses", ["Terminar o curso de japonês"])).toEqual([
      ["Sobra do ano", "R$ 21.095"], ["Terminar o curso de japonês atrás do ritmo", null],
    ]);
  });

  it("sem sala nem investimento, a manchete não inventa número", () => {
    const empty = { ...view, saved_cents: null, rooms: [] };
    expect(headline(empty, "meses")).toBe("Faltam 68 dias para o fim de 2026.");
    expect(headline({ ...empty, rooms: view.rooms }, "meses")).toBe("19 livros lidos em 2026. Faltam 68 dias.");
    expect(headline({ ...view, through: "2025-12-31", days_left: 0, year: 2025 }, "meses"))
      .toBe("19 livros lidos e R$ 12.370 guardados em 2025.");
    expect(headline({ ...view, through: null, days_left: 365, year: 2027 }, "meses")).toBe("2027 ainda não começou.");
  });

  it("Dias: o dia das contas fixas e os dias sem saída", () => {
    expect(headline(view, "dias")).toBe("Todo dia 10 saem R$ 3.200 de contas fixas.");
    expect(subline(view, "dias")).toEqual([["296", "dias até hoje"], ["34", "sem saída"], ["IPTU em 06/02,", "R$ 1.386"]]);
    expect(headline({ ...view, fixed_day: null }, "dias")).toBe("262 dias com saída em 2026.");
  });

  it("Dinheiro: a categoria que mais levou, sem artigo que dependa do gênero", () => {
    expect(headline(view, "dinheiro")).toBe("Moradia levou R$ 32.000 dos R$ 105 mil que saíram.");
    // O imposto não some em "Outras" (DD; revisão I3): o subtítulo diz quanto foi.
    expect(subline(view, "dinheiro")).toEqual([["Entradas", "R$ 125.750"], ["Guardado em 2026", "R$ 12.370"], ["Impostos", "R$ 3.636"]]);
  });

  it("Prateleira: livros, filmes e jogos; o resto pelo nome no subtítulo, sem 'marco' nem 'modo'", () => {
    expect(headline(view, "prateleira")).toBe("Já são 19 livros, 4 filmes e 2 jogos.");
    expect(subline(view, "prateleira")).toEqual([
      ["Sofá, última parcela", null], ["Notebook novo (R$ 10.000), meta concluída", null], ["Violão em pausa", null],
    ]);
    const text = JSON.stringify([headline(view, "prateleira"), subline(view, "prateleira")]);
    expect(text).not.toMatch(/marco|modo/i);
  });
});

describe("números", () => {
  it("arredonda reais sem centavos nos números grandes do Ano (voz 6.3)", () => {
    expect(moneyRound(2109525)).toBe("R$ 21.095");
    expect(moneyRound(-97500)).toBe("−R$ 975");
  });

  it("soma os meses com dado; média pelos meses contados", () => {
    expect(monthsTotals(view)).toEqual({
      entradas: 12575000, saidas: 10465475, sobra: 2109525, closed: 9, counted: 10, average: 210953,
    });
  });

  it("destaca as três maiores e Impostos, e junta o resto em Outras 7 (DD; revisão I3)", () => {
    const { top, rest } = moneyHighlights(view.categories);
    expect(top.map((item) => item.name)).toEqual(["Moradia", "Mercado", "Casa e manutenção", "Impostos"]);
    expect(rest).toEqual({ count: 7, saidas_cents: 4226390 });
  });

  it("sem Impostos no ano, a quarta maior entra no lugar", () => {
    const categories = view.categories.filter((item) => item.name !== "Impostos");
    expect(moneyHighlights(categories).top.map((item) => item.name)).toEqual(["Moradia", "Mercado", "Casa e manutenção", "Educação"]);
    const big = view.categories.map((item) => item.name === "Impostos" ? { ...item, saidas_cents: 5_000_000 } : item);
    expect(moneyHighlights([...big].sort((a, b) => b.saidas_cents - a.saidas_cents)).top.map((item) => item.name))
      .toEqual(["Impostos", "Moradia", "Mercado", "Casa e manutenção"]);
  });

  it("empilha cada mês pelos mesmos destaques; Outras fecha o total do mês", () => {
    const { months } = moneyStacks(view);
    expect(months).toHaveLength(10);
    expect(months[1]).toEqual({ month: "2026-02", total: 1135110, values: [320000, 141080, 98000, 213600, 362430] });
    expect(months.every((month) => month.values.reduce((a, b) => a + b, 0) === month.total)).toBe(true);
  });

  it("rótulo direto de cada área, com o período quando a categoria não aparece todo mês (revisão de tela M8)", () => {
    expect(areaLabels(moneyStacks(view))).toEqual(["Moradia", "Mercado", "Casa e manutenção", "Impostos, jan a mar", "Outras 7"]);
  });

  it("conta a prateleira pelas salas e pelas listas", () => {
    expect(shelfCounts(view)).toEqual({ books: 19, pages: 6672, games: 2, playMinutes: 4140, films: 4, goals: 1, installments: 1 });
  });

  it("sala com cache antigo diz o estado e a última consulta (revisão I4)", () => {
    expect(roomSource(view, "reading")).toBeNull();
    expect(roomSource(view, "gaming")).toBe("sala fechada, última consulta ontem às 22:10");
    const stale = view.rooms.map((room) => room.room === "reading" ? { ...room, stale: true, last_consultation: "última consulta em 20/10" } : room);
    expect(roomSource({ ...view, rooms: stale }, "reading")).toBe("dados antigos, última consulta em 20/10");
  });

  it("a estante conta pelo nome da coisa, não 'item de lista' (revisão de tela M7)", () => {
    const of = (month: string) => view.events.filter((event) => event.month === month);
    expect(shelfMonthLine(of("2026-01"))).toBe("1 filme visto");
    expect(shelfMonthLine(of("2026-03"))).toBe("1 compra quitada · 1 meta concluída");
    expect(shelfMonthLine(of("2026-10"))).toBe("1 hábito pausado");
    expect(shelfMonthLine(of("2026-02"))).toBe("nada com data");
    const two = [...of("2026-01"), { ...of("2026-01")[0], title: "Ran" }, { ...of("2026-01")[0], title: "Ozark", domain: "serie" }];
    expect(shelfMonthLine(two)).toBe("2 filmes vistos · 1 série vista");
    const goals = [...of("2026-03"), { ...of("2026-03")[1], title: "Reserva" }].filter((event) => event.kind === "meta_concluida");
    expect(shelfMonthLine(goals)).toBe("2 metas concluídas");
  });

  it("estação do Rio por mês", () => {
    expect(["2026-01", "2026-04", "2026-07", "2026-10", "2026-12"].map(seasonOf))
      .toEqual(["verao", "outono", "inverno", "primavera", "verao"]);
  });
});

describe("Dias: escala com o zero separado e cinco faixas fixas (DD Ano › Dias)", () => {
  const day = (cents: number | null, done = 0, habits = 0) => ({ date: "2026-02-06", saidas_cents: cents, done_count: done, habit_count: habits });
  it("gastos", () => {
    expect([0, 1, 9999, 10000, 24999, 25000, 49999, 50000, 99999, 100000, 450000].map((cents) => dayLevel(day(cents), "gastos")))
      .toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(dayLevel(day(null), "gastos")).toBeNull();
  });
  it("feito e hábitos pela quantidade, até 5", () => {
    expect([0, 1, 3, 7].map((n) => dayLevel(day(0, n), "feito"))).toEqual([0, 1, 3, 5]);
    expect(dayLevel(day(0, 0, 2), "habitos")).toBe(2);
  });
  it("Tudo é a média arredondada das camadas com dado, não nota de produtividade", () => {
    expect(dayLevel(day(30000, 4, 2), "tudo")).toBe(3);
    expect(dayLevel(day(0, 0, 0), "tudo")).toBe(0);
  });
});

describe("próximo passo", () => {
  it("leva para revisar o mês aberto", () => {
    expect(nextStep(view)).toEqual({
      title: "Outubro está importado, com 4 lançamentos para revisar.",
      meta: "Fechar outubro deixa o ano em dia.",
      label: "Revisar os 4 lançamentos",
      to: "/mes/2026-10/fechamento",
    });
  });
  it("mês revisado pede o fechamento; ano em dia não mostra cartão", () => {
    const months = view.months.map((month) => month.month === "2026-10" ? { ...month, state: "revisado" as const, pending_count: 0 } : month);
    expect(nextStep({ ...view, months })).toMatchObject({ title: "Outubro está revisado.", label: "Fechar outubro" });
    const closed = view.months.map((month) => month.month === "2026-10" ? { ...month, state: "fechado" as const, pending_count: 0 } : month);
    expect(nextStep({ ...view, months: closed })).toBeNull();
  });
  it("um mês antigo ainda aberto vem antes do mês atual", () => {
    const months = view.months.map((month) => month.month === "2026-03" ? { ...month, state: "importado" as const, pending_count: 1 } : month);
    expect(nextStep({ ...view, months })).toMatchObject({
      title: "Março está importado, com 1 lançamento para revisar.", label: "Revisar o lançamento", to: "/mes/2026-03/fechamento",
    });
  });
});
