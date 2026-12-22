import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import DayPicker from "../src/components/QuickCapture/DayPicker";
import { emptyDraft, resolve, type Draft } from "../src/components/QuickCapture/draft";
import { dayLine, fitReason } from "../src/components/QuickCapture/fit";
import { toItems } from "../src/components/QuickCapture/lines";
import PastedList from "../src/components/QuickCapture/PastedList";
import Suggestions from "../src/components/QuickCapture/Suggestions";

const TODAY = "2026-10-26";
const text = (html: string) => html.replace(/<svg.*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const suggestions = (phrase: string, more: Partial<Draft> = {}, keepDue = false, line?: number) => renderToStaticMarkup(createElement(Suggestions, {
  view: resolve({ ...emptyDraft, text: phrase, ...more }, TODAY, { keepDue }), today: TODAY, line, onOffer: vi.fn(), onMinutes: vi.fn(),
}));

test("sem nada a sugerir, nada aparece; a hora não vira botão", () => {
  expect(text(suggestions("Comprar pão"))).toBe("");
  expect(text(suggestions("dentista 15h"))).toBe("");
});
test("cada sugestão é um botão com dia da semana e data", () => {
  expect(text(suggestions("cancelar reunião de sexta"))).toBe("Planejar para sex 30");
  expect(text(suggestions("pagar luz até sexta"))).toBe("Prazo sex 30");
  expect(text(suggestions("comprar pão hoje"))).toBe("Planejar para seg 26");
  expect(text(suggestions("reunião segunda"))).toBe("Planejar para seg 26 Planejar para seg 2/11");
  expect(text(suggestions("reunião dia 20/10"))).toBe("Planejar para qua 20/10/2027");
  expect(text(suggestions("ler 30 min"))).toBe("Usar “30 min” como tempo");
});
test("aplicada, o botão continua no lugar, marcado para quem vê e para quem ouve", () => {
  const before = suggestions("reunião sexta"), after = suggestions("reunião sexta", { day: { key: "day:sexta", date: "2026-10-30", on: TODAY } });
  expect(before).toContain('aria-pressed="false"');
  expect(after).toContain('aria-pressed="true"');
  expect(after).toContain("#i-concluido");
  expect(text(after)).toBe(text(before));
});
test("no celular, o prazo escrito diz que não é gravado", () => {
  expect(text(suggestions("pagar luz até sexta", {}, true))).toBe("Planejar para sex 30 No celular o prazo não é gravado: “até sexta” fica só no título.");
});
test("repetição e prazo ultrapassado são ditos em uma linha", () => {
  expect(text(suggestions("todo dia 5 pagar aluguel"))).toBe("“todo dia 5” guarda uma tarefa só, sem repetir.");
  expect(text(suggestions("entregar até quarta", { when: "2026-10-30", due: { key: "due:ate quarta", date: "2026-10-28", on: TODAY } }))).toContain("O dia fica depois do prazo, qua 28.");
});

test("os dias marcam o destino, inclusive fora da primeira página", () => {
  const picker = (value: string | null) => renderToStaticMarkup(createElement(DayPicker, { today: TODAY, value, onPick: vi.fn() }));
  expect(text(picker(TODAY))).toBe("Para quando Hoje Amanhã Sem data qua 28 qui 29 sex 30 sáb 31 dom 1º");
  expect(picker(TODAY)).toMatch(/aria-pressed="true"[^>]*>Hoje</);
  expect(picker("2026-10-30")).toMatch(/aria-pressed="true"[^>]*>sex 30</);
  expect(picker("2026-11-02")).toMatch(/aria-pressed="true"[^>]*>seg 2\/11</);
  expect(picker(null)).toMatch(/aria-pressed="true"[^>]*>Sem data</);
});

test("lista colada: cada linha com o seu botão e, no fim, um para todas", () => {
  const html = renderToStaticMarkup(createElement(PastedList, { id: "lista", items: toItems(["dentista terça 15h", "pagar luz até sexta", "comprar pão"]), today: TODAY, shared: "Amanhã", escBack: true, onChange: vi.fn(), onEmpty: vi.fn() }));
  expect(html.match(/<select/g)).toHaveLength(3);
  expect(html.match(/value="2026-10-27" selected=""/g)).toHaveLength(3);
  expect(text(html)).toContain("Planejar para ter 27 na tarefa 1");
  expect(text(html)).toContain("Prazo sex 30 na tarefa 2");
  expect(text(html)).toMatch(/Usar os dias sugeridos$/);
});
test("no reenvio incerto, a linha mostra o dia que foi enviado", () => {
  const items = toItems(["comprar pão"]);
  const html = renderToStaticMarkup(createElement(PastedList, { id: "lista", items, today: "2026-10-27", shared: "Hoje", escBack: false, onChange: vi.fn(), onEmpty: vi.fn(),
    sent: { [items[0].client_id]: { planned_on: TODAY } } }));
  expect(html).toMatch(/value="2026-10-26" selected=""/);
});

test("a conta do que cabe se explica com os números do Hoje", () => {
  expect(fitReason({ livre_min: 420, margem_pct: 30, capacidade_min: 294, planejado_min: 90, saldo_min: 204, tarefas_sem_estimativa: 0 }, 60))
    .toBe("7 h sem compromisso hoje, menos a margem de 30% (2 h 06) e 1 h 30 em tarefas: 3 h 24. Aqui entram mais 1 h.");
  expect(fitReason({ livre_min: 60, margem_pct: 30, capacidade_min: 42, planejado_min: 90, saldo_min: -48, tarefas_sem_estimativa: 2 }, 15))
    .toBe("1 h sem compromisso hoje, menos a margem de 30% (18 min) e 1 h 30 em tarefas: já passava 48 min. Aqui entram mais 15 min. 2 tarefas sem estimativa ficaram fora da conta.");
});
test("outro dia mostra só o que já está nele, sem prometer que cabe", () => {
  expect(dayLine({ planned_count: 0, planned_min: 0 }, "sex 30")).toBe("Nada planejado em sex 30.");
  expect(dayLine({ planned_count: 1, planned_min: 60 }, "sex 30")).toBe("Já há 1 tarefa em sex 30 (1 h).");
  expect(dayLine({ planned_count: 2, planned_min: 0 }, "sex 30")).toBe("Já há 2 tarefas em sex 30.");
});
