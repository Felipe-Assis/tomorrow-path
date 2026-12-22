import { describe, expect, test } from "vitest";
import { choose, dayPage, dayShort, emptyDraft, pageDays, resolve, saveTaskLabel, savedNotice, toggleMinutes, toggleOffer, typeText, type Draft } from "../src/components/QuickCapture/draft";
import { lineView, suggestedDays, toItems } from "../src/components/QuickCapture/lines";

const TODAY = "2026-10-26", NEXT = "2026-10-27"; // segunda e terça
const draft = (text: string, more: Partial<Draft> = {}): Draft => ({ ...emptyDraft, text, ...more });
/** Toca na sugestão de número `n`. */
const tap = (from: Draft, n = 0, today = TODAY, keepDue = false) => toggleOffer(from, resolve(from, today, { keepDue }).offers[n], today);
const dates = (from: Draft, today = TODAY) => resolve(from, today).offers.map((item) => item.date);

test("sem toque nada entra: vale Hoje, o prazo não é gravado e o título é o texto", () => {
  for (const text of ["Comprar pão", "dentista terça 15h", "pagar a luz até sexta", "reunião segunda", "ler 30 min"]) {
    const view = resolve(draft(`  ${text} `), TODAY);
    expect(view).toMatchObject({ title: text, planned_on: TODAY, due_on: null, estimate_min: null, named: false, late: false });
    expect(saveTaskLabel(view, TODAY)).toBe("Guardar tarefa");
  }
});

describe("um toque aplica, outro desfaz", () => {
  test("dia", () => {
    const used = tap(draft("dentista terça 15h")), view = resolve(used, TODAY);
    expect(view).toMatchObject({ title: "dentista terça 15h", planned_on: "2026-10-27", due_on: null, named: true, offers: [{ used: true }] });
    expect(saveTaskLabel(view, TODAY)).toBe("Guardar em ter 27");
    expect(savedNotice(view, TODAY)).toBe("Tarefa guardada em ter 27.");
    expect(tap(used)).toEqual(draft("dentista terça 15h"));
  });
  test("prazo leva a tarefa para o dia dele, e outro dia à mão mantém o prazo", () => {
    const used = tap(draft("pagar a luz até sexta"));
    expect(resolve(used, TODAY)).toMatchObject({ title: "pagar a luz até sexta", planned_on: "2026-10-30", due_on: "2026-10-30", named: true });
    expect(resolve(choose(used, "Amanhã"), TODAY)).toMatchObject({ planned_on: "2026-10-27", due_on: "2026-10-30", late: false });
    expect(resolve(tap(used), TODAY)).toMatchObject({ planned_on: TODAY, due_on: null });
  });
  test("dia e prazo na mesma frase são independentes", () => {
    const both = tap(tap(draft("relatório amanhã, prazo sexta"), 0), 1);
    expect(resolve(both, TODAY)).toMatchObject({ planned_on: "2026-10-27", due_on: "2026-10-30" });
  });
  test("com dois sentidos, um botão troca o outro", () => {
    const first = tap(draft("reunião segunda"), 0), second = tap(first, 1);
    expect(resolve(second, TODAY)).toMatchObject({ planned_on: "2026-11-02", offers: [{ used: false }, { used: true }] });
  });
  test("duração", () => {
    const { minutes } = resolve(draft("ler 30 min"), TODAY), used = toggleMinutes(draft("ler 30 min"), minutes!);
    expect(resolve(used, TODAY)).toMatchObject({ title: "ler 30 min", estimate_min: 30, minutesUsed: true });
    expect(toggleMinutes(used, minutes!)).toEqual(draft("ler 30 min"));
  });
  test("o dia tocado à mão antes volta ao desfazer; tocado depois, solta a sugestão", () => {
    const used = tap(choose(draft("reunião sexta"), "Amanhã"));
    expect(resolve(used, TODAY).planned_on).toBe("2026-10-30");
    expect(resolve(tap(used), TODAY).planned_on).toBe("2026-10-27");
    expect(resolve(choose(used, "2026-10-31"), TODAY)).toMatchObject({ planned_on: "2026-10-31", offers: [{ used: false }] });
  });
});

describe("continuar digitando", () => {
  test.each([
    ["reunião de sexta", "reunião de sexta da semana que vem", "2026-11-06"],
    ["reunião dia 10", "reunião dia 10 de dezembro", "2026-12-10"],
    ["reunião dia 10", "reunião dia 10/12", "2026-12-10"],
    ["reunião de sexta", "reunião de quinta", "2026-10-29"],
    ["reunião sexta", "reunião sexta-feira", "2026-10-30"],
  ])("trecho que muda derruba a escolha e traz outra sugestão: %s, %s", (before, after, offered) => {
    const next = typeText(tap(draft(before)), after);
    expect(resolve(next, TODAY)).toMatchObject({ planned_on: TODAY, named: false, offers: [{ date: offered, used: false }] });
  });
  test("some também quando o trecho deixa de ser um dia, e o prazo cai junto", () => {
    expect(resolve(typeText(tap(draft("reunião sexta")), "reunião sexta passada"), TODAY)).toMatchObject({ planned_on: TODAY, offers: [] });
    expect(resolve(typeText(tap(draft("pagar até sexta")), "pagar"), TODAY)).toMatchObject({ planned_on: TODAY, due_on: null });
  });
  test("escrever em volta não muda a escolha", () => {
    expect(resolve(typeText(tap(draft("reunião de sexta")), "Reunião de sexta 15h com a Bia"), TODAY).planned_on).toBe("2026-10-30");
  });
  test("dia tocado à mão continua valendo com qualquer texto", () => {
    expect(resolve(typeText(choose(draft("reunião de sexta"), "2026-10-31"), "mercado quinta"), TODAY).planned_on).toBe("2026-10-31");
  });
  test("apagar a duração aceita tira o tempo; a escolhida à mão fica", () => {
    const used = draft("ler 45 min", { estimate: 45, minutesKey: "45 min" });
    expect(typeText(used, "ler 45 min no sofá").estimate).toBe(45);
    expect(typeText(used, "ler")).toMatchObject({ estimate: null, minutesKey: undefined });
    expect(typeText(draft("ler", { estimate: 60 }), "ler mais").estimate).toBe(60);
  });
});

describe("virada do dia", () => {
  test("a data aceita é absoluta", () => {
    const used = tap(draft("dentista amanhã"));
    expect(resolve(used, NEXT)).toMatchObject({ planned_on: "2026-10-27", offers: [{ date: "2026-10-27", used: true }] });
    expect(saveTaskLabel(resolve(used, NEXT), NEXT)).toBe("Guardar para hoje");
    expect(resolve(typeText(used, "dentista amanhã 15h"), NEXT).planned_on).toBe("2026-10-27");
    // "sexta" aceita na quinta continua sexta depois da meia-noite.
    const friday = tap(draft("reunião sexta"), 0, "2026-10-29");
    expect(resolve(friday, "2026-10-30").planned_on).toBe("2026-10-30");
    // Depois que ela passa, vale hoje, e os dois botões dizem isso.
    const late = resolve(friday, "2026-10-31");
    expect(late).toMatchObject({ planned_on: "2026-10-31", offers: [{ date: "2026-10-31", used: true }] });
    expect(saveTaskLabel(late, "2026-10-31")).toBe("Guardar para hoje");
    expect(tap(friday, 0, "2026-10-31")).toEqual(draft("reunião sexta"));
  });
  test("prazo aceito que passou continua gravado, a tarefa vai para hoje e o atraso é avisado", () => {
    const used = tap(draft("pagar até hoje"));
    expect(resolve(used, NEXT)).toMatchObject({ planned_on: NEXT, due_on: TODAY, late: true, offers: [{ kind: "due", date: TODAY, used: true }] });
  });
  test("na lista e no celular também não se guarda no passado", () => {
    const list = suggestedDays(toItems(["jantar hoje", "pagar até hoje"]), TODAY)!.toggle();
    expect(list.map((item) => { const v = lineView(item, "2026-10-29", "Sem data"); return [v.planned_on, v.due_on]; })).toEqual([["2026-10-29", null], ["2026-10-29", TODAY]]);
    const phone = tap(draft("pagar até hoje"), 0, TODAY, true);
    expect(resolve(phone, "2026-10-29", { keepDue: true })).toMatchObject({ planned_on: "2026-10-29", due_on: null, offers: [{ date: "2026-10-29", used: true }] });
  });
  test("sem toque, a sugestão conta do dia novo e mostra a data", () => {
    expect(dates(draft("dentista amanhã"), NEXT)).toEqual(["2026-10-28"]);
  });
  test("Hoje e Amanhã tocados à mão acompanham o dia novo; data que passou vira hoje", () => {
    expect(resolve(draft("Comprar pão"), NEXT).planned_on).toBe(NEXT);
    expect(resolve(choose(draft("Comprar pão"), "Amanhã"), NEXT).planned_on).toBe("2026-10-28");
    expect(resolve(choose(draft("Pão"), "2026-10-28"), "2026-10-29").planned_on).toBe("2026-10-29");
  });
});

test("prazo antes do dia escolhido é avisado, sem impedir", () => {
  const used = tap(draft("pagar a luz até sexta"));
  expect(resolve(choose(used, "2026-11-02"), TODAY)).toMatchObject({ late: true, planned_on: "2026-11-02", due_on: "2026-10-30" });
  expect(resolve(choose(used, "Sem data"), TODAY)).toMatchObject({ late: false, planned_on: null });
});

test("no celular o prazo só sugere o dia, e a tela sabe que ele se perde", () => {
  const before = draft("pagar a luz até sexta");
  expect(resolve(before, TODAY, { keepDue: true })).toMatchObject({ lost: "até sexta", offers: [{ kind: "day", date: "2026-10-30" }] });
  expect(resolve(tap(before, 0, TODAY, true), TODAY, { keepDue: true })).toMatchObject({ planned_on: "2026-10-30", due_on: null, late: false });
  expect(resolve(before, TODAY).lost).toBeNull();
});

describe("lista colada: usar os dias sugeridos", () => {
  const items = toItems(["dentista terça 15h", "pagar luz até sexta", "comprar pão", "reunião segunda"]);
  const plan = (list: typeof items) => list.map((item) => { const v = lineView(item, TODAY, "Hoje"); return [v.planned_on, v.due_on]; });
  test("aplica os certos de uma vez, deixa a linha de dois sentidos, e outro toque desfaz", () => {
    const { used, toggle } = suggestedDays(items, TODAY)!;
    expect(used).toBe(false);
    const all = toggle();
    expect(plan(all)).toEqual([["2026-10-27", null], ["2026-10-30", "2026-10-30"], [TODAY, null], [TODAY, null]]);
    expect(suggestedDays(all, TODAY)!.used).toBe(true);
    expect(plan(suggestedDays(all, TODAY)!.toggle())).toEqual(plan(items));
  });
  test("não troca o dia escolhido à mão, e some quando não há o que aplicar", () => {
    const [first, ...others] = items, chosen = [{ ...first, marks: { when: "Sem data" } }, ...others];
    expect(plan(suggestedDays(chosen, TODAY)!.toggle())[0]).toEqual([null, null]);
    expect(suggestedDays(toItems(["comprar pão", "reunião segunda"]), TODAY)).toBeNull();
  });
});

test("rótulos: sempre dia da semana e data; mês fora dos próximos dias, ano só quando muda", () => {
  expect([TODAY, "2026-10-30", "2026-11-01", "2026-11-02", "2027-01-12"].map((date) => dayShort(date, TODAY))).toEqual(["seg 26", "sex 30", "dom 1º", "seg 2/11", "ter 12/01/2027"]);
});

test("os outros dias vêm em grupos de cinco, depois de amanhã", () => {
  expect(pageDays(TODAY, 0)).toEqual(["2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01"]);
  expect(dayPage("2026-10-30", TODAY)).toBe(0);
  expect(dayPage("2026-11-02", TODAY)).toBe(1);
  expect(dayPage(TODAY, TODAY)).toBe(0);
  expect(dayPage(null, TODAY)).toBe(0);
});
