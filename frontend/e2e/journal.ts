// Serve à tela as respostas que a API daria para um ano fictício (tests/journal_scenario.py). Sai do
// cálculo de verdade, sem gravar nada no banco compartilhado dos e2e.
import type { Page } from "@playwright/test";
import type { components } from "../src/api/types";
import { runPython } from "./python";

type S = components["schemas"];
export interface Journal { entries: number; view: S["JournalView"]; weeks: Record<string, S["JournalWeek"][]>; days: Record<string, S["JournalDayView"]> }
export type Scenario = "semanas" | "fatura" | "revisar" | "pouco" | "vazio";

const cache = new Map<Scenario, Journal>();

export function journal(name: Scenario): Journal {
  let data = cache.get(name);
  if (!data) cache.set(name, data = JSON.parse(runPython(["-m", "tests.journal_scenario", name]).toString("utf8")) as Journal);
  return data;
}

export async function serveJournal(page: Page, name: Scenario): Promise<Journal> {
  const data = journal(name);
  await page.clock.setFixedTime(new Date(`${data.view.today}T15:00:00-03:00`));
  await page.route(/\/api\/rituals\/journal/, (route) => {
    const url = new URL(route.request().url());
    const date = /days\/(.+)$/.exec(url.pathname)?.[1];
    if (date) return route.fulfill(data.days[date] ? { json: data.days[date] } : { status: 404, json: { detail: "fora do cenário" } });
    return route.fulfill({ json: url.pathname.endsWith("/weeks") ? data.weeks[url.searchParams.get("month")!] : data.view });
  });
  return data;
}
