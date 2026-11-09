import { describe, expect, it } from "vitest";
import {
  dayAria, dueLink, dueRows, headline, kicker, measuredDays, mondayOf, share, stepCard, subline, type WeekView,
} from "../src/views/Semana/model";

const day = (date: string, state: "passado" | "hoje" | "futuro", planned: number, extra: Partial<WeekView["sheet"]["days"][number]> = {}) => ({
  date, state, planned_min: planned, agenda_min: null, window_min: 600, areas: [], done_count: 0, spent_cents: 0, pending_cents: 0, ...extra,
  planned_count: 1, unestimated_count: 0, actual_min: 0, reported_count: 0,
});

// Dados do dia: semana de 19 a 25/10 às 08:40 de sábado (dados-do-dia, "Fatos" e D7).
const view: WeekView = {
  calendar_status: "ok", calendar_last_success_at: null, calendar_errors: [],
  week_start: "2026-10-19", current_week: "2026-10-19", today: "2026-10-24",
  left_open: [],
  review: null,
  daily_metrics: null,
  sheet: {
    start: "2026-10-19", end: "2026-10-25", today: "2026-10-24",
    calendar_connected: true, sunday_without_agenda: true,
    planned_min: 1540, done_count: 13, spent_cents: 84223, pending_cents: 0,
    planned_count: 7, unestimated_count: 0, actual_min: 0, reported_count: 0,
    next_goal_minutes: 0, next_goal_missing_count: 0,
    days: [
      day("2026-10-19", "passado", 225), day("2026-10-20", "passado", 210),
      day("2026-10-21", "passado", 395, {
        areas: [{ name: "Trabalho", minutes: 375 }, { name: "Casa", minutes: 20 }], done_count: 2, spent_cents: 18030,
      }),
      day("2026-10-22", "passado", 225), day("2026-10-23", "passado", 180),
      day("2026-10-24", "hoje", 280), day("2026-10-25", "futuro", 25),
    ],
    areas: [{ name: "Trabalho", minutes: 1005, days: 5 }],
    over_limit: [{ category: "Restaurantes", limit_cents: 60000, spent_cents: 81240, exceeded_cents: 21240 }],
    habits: [], goals: [],
    upcoming: [
      { on: "2026-10-24", kind: "fatura_fecha", name: "Fatura do Nubank", amount_cents: 431280, month: "2026-10" },
      { on: "2026-11-01", kind: "fatura_vence", name: "Fatura do Nubank", amount_cents: 431280, month: "2026-10" },
    ],
    next_days: [],
  },
};

describe("manchete e subtítulo da Semana (voz §6.4)", () => {
  it("diz as tarefas feitas e a categoria que passou do limite", () => {
    expect(headline(view)).toBe("13 tarefas feitas até agora. Restaurantes passou do limite.");
  });
  it("o subtítulo traz os números que a manchete não disse", () => {
    expect(subline(view)).toEqual([["25 h 40", "planejadas"], ["R$ 842,23", "de saídas"], [null, "domingo sem agenda"]]);
  });
  it("nunca diz 'domingo livre' e, sem agenda, não fala do domingo", () => {
    const off = { ...view, sheet: { ...view.sheet, calendar_connected: false, sunday_without_agenda: false } };
    expect(subline(off).flat().join(" ")).not.toMatch(/domingo/);
    expect(subline(view).flat().join(" ")).not.toMatch(/livre/);
  });
  it("singular, zero, semana passada e mais de uma categoria", () => {
    const sheet = { ...view.sheet, over_limit: [] };
    expect(headline({ ...view, sheet: { ...sheet, done_count: 1 } })).toBe("1 tarefa feita até agora.");
    expect(headline({ ...view, sheet: { ...sheet, done_count: 0 } })).toBe("Nenhuma tarefa feita até agora.");
    expect(headline({ ...view, current_week: "2026-10-26", sheet: { ...sheet, done_count: 15 } })).toBe("15 tarefas feitas na semana.");
    const two = [...view.sheet.over_limit, { category: "Lazer", limit_cents: 1, spent_cents: 2, exceeded_cents: 1 }];
    expect(headline({ ...view, sheet: { ...view.sheet, over_limit: two } })).toBe("13 tarefas feitas até agora. Restaurantes e Lazer passaram do limite.");
    const three = [...two, { category: "Mercado", limit_cents: 1, spent_cents: 2, exceeded_cents: 1 }];
    expect(headline({ ...view, sheet: { ...view.sheet, over_limit: three } })).toBe("13 tarefas feitas até agora. Restaurantes e mais 2 passaram do limite.");
  });
  it("semana sem nada planejado, feito nem hábito fica em branco, sem cobrança", () => {
    const blank = { ...view.sheet, planned_count: 0, planned_min: 0, done_count: 0, habits: [], over_limit: [] };
    expect(headline({ ...view, sheet: blank })).toBe("A semana ainda está em branco.");
    expect(headline({ ...view, week_start: "2026-10-26", sheet: blank })).toBe("A semana ainda está em branco.");
    expect(headline({ ...view, current_week: "2026-10-26", sheet: blank })).toBe("A semana ficou em branco.");
    // Basta uma coisa planejada para a manchete voltar a contar as tarefas feitas.
    expect(headline({ ...view, sheet: { ...blank, planned_count: 1, planned_min: 30 } })).toBe("Nenhuma tarefa feita até agora.");
  });
  it("saídas a revisar entram separadas", () => {
    expect(subline({ ...view, sheet: { ...view.sheet, pending_cents: 3800 } })).toContainEqual(["R$ 38,00", "a revisar"]);
  });
  it("rótulo com o período, longo e curto", () => {
    expect(kicker("2026-10-19")).toEqual({ long: "19 a 25 de outubro", short: "19 a 25/10" });
    expect(kicker("2026-10-26")).toEqual({ long: "26 de outubro a 1º de novembro", short: "26/10 a 01/11" });
  });
});

describe("Logo ali (dados-do-dia, D7)", () => {
  it("fatura fecha hoje e vence 01/11", () => {
    expect(dueRows(view).map((row) => [row.label, row.value])).toEqual([["Fatura fecha", "hoje"], ["Fatura vence", "01/11"]]);
  });
  it("abre o Calendário no dia 24 e com Vencimentos ligado", () => {
    expect(dueLink(view.sheet.upcoming[0])).toBe("/mes/2026-10?dia=2026-10-24");
    expect(dueLink(view.sheet.upcoming[1])).toBe("/mes/2026-10#vencimentos");
  });
  it("com dois cartões, diz qual fatura", () => {
    const other = { ...view.sheet.upcoming[1], name: "Fatura do Inter" };
    const rows = dueRows({ ...view, sheet: { ...view.sheet, upcoming: [...view.sheet.upcoming, other] } });
    expect(rows.map((row) => row.label)).toEqual(["Fatura do Nubank fecha", "Fatura do Nubank vence", "Fatura do Inter vence"]);
  });
});

describe("janelas e fases", () => {
  it("a % do dia e o nome acessível de cada janela", () => {
    expect(share(view.sheet.days[2])).toBe(66);
    expect(share({ ...view.sheet.days[2], window_min: null })).toBeNull();
    expect(dayAria(view.sheet.days[2])).toBe("Quarta, 21: 66 % do dia, 6 h 35 planejadas. Trabalho 6 h 15, casa 20 min.");
    expect(dayAria(view.sheet.days[5])).toMatch(/^Sábado, 24, hoje: 47 % do dia/);
    expect(dayAria(view.sheet.days[6])).toMatch(/^Domingo, 25, ainda pela frente/);
  });
  it("segunda-feira da semana de qualquer dia", () => {
    expect(mondayOf("2026-10-25")).toBe("2026-10-19");
    expect(mondayOf("2026-10-19")).toBe("2026-10-19");
    expect(mondayOf("2026-11-01")).toBe("2026-10-26");
  });
  it("Rever mostra a medida do limite e pergunta pelo mês seguinte", () => {
    expect(stepCard(view, "rever")).toEqual({
      title: "Restaurantes passou do limite em R$ 212,40",
      meta: "R$ 812,40 de R$ 600,00 até agora. Subir o limite ou gastar menos em novembro?",
    });
  });
  it("Limpar nomeia as tarefas que ficaram", () => {
    const task = (title: string) => ({ id: 1, title, area_id: null, area_name: null, planned_on: "2026-10-20", due_on: null, state: "aberta" as const, estimate_min: null, done_at: null, revision: 1 });
    expect(stepCard({ ...view, left_open: [task("Marcar dentista"), task("Ligar para a tia")] }, "limpar").title).toBe("Ficaram 2 tarefas abertas nesta semana.");
    expect(stepCard(view, "limpar").title).toBe("Nenhuma tarefa ficou aberta nesta semana.");
  });
});

describe("dias com medida", () => {
  it("diz em quantos dias a média se apoia", () => {
    expect(measuredDays(1)).toBe("em 1 dia com medida");
    expect(measuredDays(4)).toBe("em 4 dias com medida");
    expect(measuredDays(1200)).toBe("em 1.200 dias com medida");
  });
});
