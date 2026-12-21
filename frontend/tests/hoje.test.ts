import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AgendaFoot, eventBlocks } from "../src/views/Hoje/shared";
import {
  absence, barText, closeHeadline, dayPosition, headline, invoiceText, isVolta, nextStep, subline, voltaHeadline,
  type TodayView,
} from "../src/views/Hoje/model";

const at = (hm: string) => new Date(`2026-10-24T${hm}:00-03:00`);
const task = (id: number, title: string, estimate_min: number | null, extra: Partial<TodayView["tasks"][number]> = {}) => ({
  id, title, estimate_min, area_id: null, area_name: null, planned_on: "2026-10-24", due_on: null,
  state: "aberta" as const, done_at: null, revision: 1, ...extra,
});

// Dados do dia (24/10/2026, 08:40): agenda simulada do apêndice e as três tarefas.
const view: TodayView = {
  date: "2026-10-24", window: { wake: "08:00", bed: "18:00" }, sleep_enabled: false, night: null,
  margin_pct: 30, margin_offer: false, calendar_coverage: true, calendar_connected: true, calendar_status: "ok", calendar_last_success_at: null, calendar_errors: [],
  capacity: {
    livre_min: 405, capacidade_min: 283, planejado_min: 85, saldo_min: 198, margem_pct: 30,
    cobertura_completa: true, eventos_sem_fim: 0, tarefas_sem_estimativa: 0,
  },
  events: [
    { title: "Caminhada", start: "2026-10-24T09:00:00-03:00", end: "2026-10-24T09:45:00-03:00", transparent: false, all_day: false },
    { title: "Almoço com a família", start: "2026-10-24T11:00:00-03:00", end: "2026-10-24T12:00:00-03:00", transparent: false, all_day: false },
    { title: "Conserto do carro", start: "2026-10-24T15:00:00-03:00", end: "2026-10-24T16:30:00-03:00", transparent: false, all_day: false },
  ],
  tasks: [
    task(1, "Pagar a conta de luz", 20, { due_on: "2026-10-30" }),
    task(2, "Responder orçamento do eletricista", 25),
    task(3, "Separar livros para doar", 40),
  ],
  carried: [], invoices: [], previous_open_on: "2026-10-23", close_state: null,
};

it("dia inteiro não ocupa a linha de horários nem vira próximo evento", () => {
  const allDay = { ...view.events[0], all_day: true, title: "Dia inteiro sintético" };
  expect(eventBlocks({ ...view, events: [allDay] })).toEqual([]);
  expect(nextStep({ ...view, events: [allDay] }, at("08:40")).kind).toBe("task");
});

it("mostra talvez e sem resposta na linha e na lista de eventos", () => {
  const invitations = { ...view, events: [
    { ...view.events[0], response: "tentative" },
    { ...view.events[1], response: "needsAction" },
  ] };
  expect(eventBlocks(invitations).map(event => event.title)).toEqual(["Caminhada · talvez", "Almoço com a família · sem resposta"]);
  const list = renderToStaticMarkup(createElement(AgendaFoot, { view: invitations }));
  expect(list).toContain("talvez");
  expect(list).toContain("sem resposta");
});

describe("manchete e subtítulo do Hoje (voz §6.4)", () => {
  it("diz a sobra do apêndice", () => {
    expect(headline(view, at("08:40"))).toBe("Hoje sobram 3 h 18.");
    expect(subline(view)).toBe("Livre 4 h 43 · Planejado 1 h 25");
  });
  it("sobra negativa vira 'não cabe' sem sinal de menos", () => {
    const tight = { ...view, capacity: { ...view.capacity!, saldo_min: -30 } };
    expect(headline(tight, at("08:40"))).toBe("Hoje não cabe por 30 min.");
  });
  it("sem janela do dia, conta as tarefas sem inventar sobra", () => {
    expect(headline({ ...view, capacity: null }, at("08:40"))).toBe("3 tarefas para hoje.");
    expect(headline({ ...view, capacity: null, tasks: [] }, at("08:40"))).toBe("Nenhuma tarefa para hoje.");
    expect(subline({ ...view, capacity: null })).toBe("Planejado 1 h 25");
  });
  it("zero planejado não vira rótulo", () => {
    expect(subline({ ...view, capacity: null, tasks: [] })).toBe("");
    expect(subline({ ...view, capacity: { ...view.capacity!, planejado_min: 0 } })).toBe("Livre 4 h 43");
  });
  it("a barra planejado × livre tem frase equivalente", () => {
    expect(barText(view)).toBe("Planejado 1 h 25 de 4 h 43 livres.");
    expect(barText({ ...view, capacity: { ...view.capacity!, planejado_min: 300, saldo_min: -17 } }))
      .toBe("Planejado 5 h de 4 h 43 livres, 17 min além do livre.");
  });
});

describe("próximo passo", () => {
  it("une eventos sobrepostos antes de contar o intervalo livre", () => {
    const events = [
      { title: "A", start: at("09:00").toISOString(), end: at("10:00").toISOString(), transparent: false, all_day: false },
      { title: "B", start: at("09:30").toISOString(), end: at("11:00").toISOString(), transparent: false, all_day: false },
      { title: "C", start: at("12:00").toISOString(), end: at("13:00").toISOString(), transparent: false, all_day: false },
    ];
    expect(nextStep({ ...view, events, tasks: [] }, at("08:40")).meta)
      .toBe("Depois ficam 1 h livres, até as 12:00.");
    // A união também inclui evento já em curso e sobreposição em cadeia, fora de ordem.
    const chain = [...events, { title: "D", start: at("10:30").toISOString(), end: at("11:30").toISOString(), transparent: false, all_day: false },
      { title: "Em curso", start: at("08:00").toISOString(), end: at("10:30").toISOString(), transparent: false, all_day: false }].reverse();
    expect(nextStep({ ...view, events: chain, tasks: [] }, at("08:40")).meta)
      .toBe("Depois ficam 30 min livres, até as 12:00.");
  });
  it("limita o intervalo livre às duas pontas da janela pessoal", () => {
    const events = [
      { title: "A", start: at("06:00").toISOString(), end: at("07:00").toISOString(), transparent: false, all_day: false },
      { title: "B", start: at("19:00").toISOString(), end: at("20:00").toISOString(), transparent: false, all_day: false },
    ];
    expect(nextStep({ ...view, events, tasks: [] }, at("05:40")).meta)
      .toBe("Depois ficam 10 h livres, até as 18:00.");
  });
  it("com agenda, o próximo compromisso com a hora e quanto falta", () => {
    const step = nextStep(view, at("08:40"));
    expect(step.kind).toBe("event");
    expect(step.title).toBe("Caminhada às 09:00, em 20 min");
    expect(step.meta).toBe("Depois ficam 1 h 15 livres para pagar a conta de luz e responder orçamento do eletricista.");
  });
  it("sem agenda, a primeira tarefa aberta, com o vencimento", () => {
    const step = nextStep({ ...view, calendar_connected: false, events: [] }, at("08:40"));
    expect(step).toMatchObject({ kind: "task", title: "Pagar a conta de luz, 20 min", meta: "Vence 30/10. Depois ficam 2 tarefas para hoje." });
  });
  it("sem tarefa, o passo fica vazio: a manchete já diz e o Anotar é o gesto", () => {
    const step = nextStep({ ...view, events: [], tasks: [] }, at("08:40"));
    expect(step).toMatchObject({ kind: "empty", title: "", meta: "" });
  });
  it("depois do fim da janela, leva ao encerramento", () => {
    expect(nextStep(view, at("18:30"))).toMatchObject({ kind: "close", title: "Ficaram 3 tarefas abertas hoje" });
    expect(nextStep({ ...view, close_state: "encerrado" }, at("22:30"))).toMatchObject({ kind: "closed", title: "Dia encerrado" });
  });
});

describe("manchete ao fim do dia", () => {
  it.each(["22:00", "23:50"])("acompanha o encerramento às %s com sono ligado", (time) => {
    const sleep = { ...view, sleep_enabled: true, window: { wake: "07:30", bed: "23:30" } };
    expect(headline(sleep, at(time))).toBe("Ficaram 3 tarefas para decidir.");
    expect(subline(sleep)).toBe("Livre 4 h 43 · Planejado 1 h 25");
  });
  it("respeita o fim mais cedo da janela e não declara encerrado um dia aberto", () => {
    expect(headline(view, at("17:59"))).toBe("Hoje sobram 3 h 18.");
    expect(headline(view, at("18:00"))).toBe("Ficaram 3 tarefas para decidir.");
    expect(headline({ ...view, tasks: [] }, at("18:00"))).toBe("Nenhuma tarefa ficou aberta hoje.");
    expect(headline({ ...view, tasks: [view.tasks[0]] }, at("18:00"))).toBe("Ficou 1 tarefa para decidir.");
    expect(headline({ ...view, close_state: "encerrado" }, at("18:00"))).toBe("Dia encerrado.");
  });
});

describe("linha do dia das 05:00 à 01:00 (decisão 12)", () => {
  it("põe as pontas e o meio na escala de 20 horas", () => {
    expect(dayPosition("2026-10-24", at("05:00"))).toBe(0);
    expect(dayPosition("2026-10-24", at("15:00"))).toBe(50);
    expect(dayPosition("2026-10-24", new Date("2026-10-25T01:00:00-03:00"))).toBe(100);
    expect(dayPosition("2026-10-24", at("03:00"))).toBe(0);
  });
});

describe("fatura no Hoje (dados-do-dia D7)", () => {
  it("fecha hoje e vence 01/11", () => {
    expect(invoiceText({ id: 1, account_name: "Nubank", currency: "BRL", closes_on: "2026-10-24", due_on: "2026-11-01", total_cents: 431280, payment_status: "desconhecido" }, "2026-10-24"))
      .toBe("fecha hoje · vence 01/11");
    expect(invoiceText({ id: 1, account_name: "Nubank", currency: "BRL", closes_on: "2026-10-24", due_on: "2026-11-01", total_cents: 0, payment_status: "em_aberto" }, "2026-11-01"))
      .toBe("vence hoje");
  });
});

describe("volta depois de dias sem abrir (voz §6.4)", () => {
  const carried = [task(7, "Marcar dentista", 15, { planned_on: "2026-10-19" }), task(8, "Revisar a proposta", 60, { planned_on: "2026-10-20" }), task(9, "Ligar para a tia", 10, { planned_on: "2026-10-21" })];
  const back = { ...view, carried, previous_open_on: "2026-10-18" };
  it("só com dias sem abrir e tarefas que ficaram", () => {
    expect(isVolta(back)).toBe(true);
    expect(isVolta({ ...back, previous_open_on: "2026-10-23" })).toBe(false);
    expect(isVolta({ ...back, carried: [] })).toBe(false);
    expect(isVolta({ ...back, previous_open_on: null })).toBe(false);
  });
  it("frase da manchete e o intervalo fechado", () => {
    expect(voltaHeadline(3)).toBe("Ficaram 3 tarefas de dias anteriores. Nada se perdeu.");
    expect(voltaHeadline(1)).toBe("Ficou 1 tarefa de dias anteriores. Nada se perdeu.");
    expect(voltaHeadline(0)).toBe("Tudo resolvido. Nada se perdeu.");
    expect(absence(back)).toBe("de 18 a 23/10");
  });
});

describe("encerramento", () => {
  it("manchete pelo que ficou, sem dizer nada da agenda de amanhã", () => {
    expect(closeHeadline(2, null)).toBe("Ficaram 2 tarefas.");
    expect(closeHeadline(1, null)).toBe("Ficou 1 tarefa.");
    expect(closeHeadline(0, null)).toBe("Dia fechado. Nada ficou para trás.");
    expect(closeHeadline(0, "2026-10-25T01:10:00Z")).toBe("Dia encerrado às 22:10.");
  });
});
