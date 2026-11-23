// Ajustes › Lembretes (W-3): três interruptores com hora, estado real no índice e hora sugerida.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Ajustes from "../src/views/Ajustes";
import { remindersLine } from "../src/views/Ajustes/Lembretes/model";
import AjustesSecao from "../src/views/Ajustes/Secao";
import { grupos, secoes, sectionForHash } from "../src/views/Ajustes/secoes";
import { settings } from "./settings-data";

function render(page: ReturnType<typeof h>, suggestion?: { time: string | null; closings: number }, current = settings) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, retryOnMount: false } } });
  client.setQueryData(["settings"], current);
  if (suggestion) client.setQueryData(["reminders", "suggestion"], suggestion);
  return renderToStaticMarkup(h(MemoryRouter, null, h(QueryClientProvider, { client }, page)));
}

const page = () => h(AjustesSecao, { item: secoes.find(item => item.slug === "lembretes")! });

test("Lembretes fica no grupo Dia a dia e a âncora antiga leva à subpágina", () => {
  const dia = grupos.find(group => group.title === "Dia a dia")!;
  expect(dia.items.map(item => item.slug)).toContain("lembretes");
  expect(sectionForHash("#lembretes")).toBe("lembretes");
});

test("a linha do índice diz o estado real", () => {
  expect(remindersLine(settings).text).toBe("Todos desligados");
  expect(remindersLine({ ...settings, reminder_day_enabled: true, reminder_month_enabled: true, reminder_month_time: "08:30" }).text)
    .toBe("Ligados: dia às 22:00 · mês às 08:30");
  expect(render(h(Ajustes))).toContain(">Todos desligados<");
});

test("três interruptores desligados, cada um com a sua hora, e a ilustração decorativa", () => {
  const html = render(h(page));
  expect(html.match(/class="switch"/g)).toHaveLength(3);
  expect(html.match(/aria-pressed="false"/g)).toHaveLength(3);
  expect(html.match(/type="time"/g)).toHaveLength(3);
  for (const name of ["Encerrar o dia", "Revisar a semana", "Fechar o mês"]) expect(html).toContain(name);
  // O backend só avisa do mês nos dias 1 a 3 (app/services/reminders.py).
  expect(html).toContain("Dias 1 a 3, depois da hora");
  expect(html).toContain('src="/ilustracoes/12-lanterna.png"');
  expect(html).toContain('alt=""');
  expect(html).toContain("programa do Windows");
});

test("com ligados, o estado e a hora salva aparecem", () => {
  const html = render(h(page), undefined, { ...settings, reminder_week_enabled: true, reminder_week_time: "17:30" });
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html).toContain('value="17:30"');
});

test("a hora sugerida só é oferecida, nunca preenchida sozinha", () => {
  const html = render(h(page), { time: "22:30", closings: 8 });
  expect(html).toContain("Você costuma encerrar por volta das 22:30.");
  expect(html).toContain("Usar 22:30");
  expect(html).toContain('value="22:00"');
});

test("sem sugestão, ou igual à hora atual, o convite não aparece", () => {
  expect(render(h(page), { time: null, closings: 2 })).not.toContain("costuma encerrar");
  expect(render(h(page), { time: "22:00", closings: 9 })).not.toContain("costuma encerrar");
  expect(render(h(page))).not.toContain("costuma encerrar");
});
