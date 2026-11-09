import { describe, expect, it } from "vitest";
import {
  DAY_WINDOWS, batchLine, canLoad, dayWindowText, isFirstUse, loadedHeadline, loadedParts, previewHeadline, rowError, sheetSummary,
  startHeadline, startSteps, undoConflict, weekWindow, type StartFacts,
} from "../src/views/Comecar/model";
import type { components } from "../src/api/types";

type Preview = components["schemas"]["RoutinePreview"];
type Sheet = components["schemas"]["SheetPreview"];

const empty: StartFacts = {
  month: "2026-11", dayWindow: null, accounts: 0, previousTransactions: 0, currentTransactions: 0, history: null, tasks: 0, habits: 0, goals: 0, closed: null,
};
const sheet = (ok: number, ja_existe: number, erro: number): Sheet => ({ rows: [], ok, ja_existe, erro });
const preview = (tarefas: Sheet, habitos = sheet(0, 0, 0), metas = sheet(0, 0, 0)): Preview => ({
  tarefas, habitos, metas, areas_novas: [], erros: tarefas.erro + habitos.erro + metas.erro, preview_sha256: "0".repeat(64),
});

describe("primeiro uso", () => {
  it("só é primeiro uso sem conta, lançamento, tarefa, hábito nem meta", () => {
    const none = { accounts: 0, transactions: 0, tasks: 0, habits: 0, goals: 0 };
    expect(isFirstUse(none)).toBe(true);
    for (const key of Object.keys(none) as (keyof typeof none)[]) expect(isFirstUse({ ...none, [key]: 1 }), key).toBe(false);
  });
});

describe("janela do dia em um toque", () => {
  it("três opções de dez horas, com o texto curto do botão", () => {
    expect(DAY_WINDOWS).toEqual([
      { wake: "07:00", bed: "17:00", text: "7–17" },
      { wake: "08:00", bed: "18:00", text: "8–18" },
      { wake: "09:00", bed: "19:00", text: "9–19" },
    ]);
  });

  it("grava os sete dias, como pede a rota de Ajustes", () => {
    const week = weekWindow("08:00", "18:00");
    expect(Object.keys(week)).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
    expect(week["6"]).toEqual({ wake: "08:00", bed: "18:00" });
  });

  it("resume a janela salva em uma linha", () => {
    expect(dayWindowText({})).toBeNull();
    expect(dayWindowText(weekWindow("08:00", "18:00"))).toBe("08:00–18:00");
    expect(dayWindowText({ ...weekWindow("08:00", "18:00"), "5": { wake: "10:00", bed: "16:00" } })).toBe("Horários por dia");
  });

  it("definir só a janela não encerra o primeiro uso", () => {
    expect(isFirstUse({ accounts: 0, transactions: 0, tasks: 0, habits: 0, goals: 0 })).toBe(true);
    const [dia] = startSteps({ ...empty, dayWindow: "08:00–18:00" });
    expect(dia).toMatchObject({ id: "dia", done: true, state: "08:00–18:00" });
    expect(dia.actions).toEqual([{ label: "Mudar o horário", to: "/ajustes/horarios" }]);
  });
});

describe("passos do Começar", () => {
  it("seis passos, começando pelo dia, todos por fazer no banco vazio", () => {
    const steps = startSteps(empty);
    expect(steps.map((step) => step.id)).toEqual(["dia", "contas", "historico", "mes", "rotina", "fechamento"]);
    expect(steps.every((step) => !step.done)).toBe(true);
    expect(steps[0].actions).toEqual([]);
    expect(steps.map((step) => step.state)).toEqual([
      "Sem horário ainda.",
      "Nenhuma conta ainda.",
      "Nenhum lançamento antes de novembro.",
      "Novembro ainda não tem lançamentos.",
      "Nenhuma tarefa, hábito ou meta ainda.",
      "Nenhum mês fechado ainda.",
    ]);
    expect(startHeadline(steps)).toBe("Comece pelo seu dia.");
  });

  it("cada passo leva ao próximo gesto, e o último ao fechamento do mês atual", () => {
    const [, contas, historico, mes, rotina, fechamento] = startSteps(empty);
    expect(contas.actions).toEqual([{ label: "Cadastrar as contas", to: "/dinheiro/contas" }]);
    expect(historico.actions).toEqual([{ label: "Importar o histórico", to: "/mes/2026-11/importacao" }]);
    expect(mes.actions).toEqual([{ label: "Importar extrato ou fatura", to: "/mes/2026-11/importacao" }]);
    expect(rotina.actions).toEqual([{ label: "Carregar a planilha", to: "/comecar/rotina" }, { label: "Colar uma lista de tarefas", capture: true }]);
    expect(fechamento.actions).toEqual([{ label: "Ir para o fechamento", to: "/mes/2026-11/fechamento" }]);
  });

  it("o estado real de cada passo vem dos números da API", () => {
    const steps = startSteps({ ...empty, dayWindow: "08:00–18:00", accounts: 2, previousTransactions: 40, currentTransactions: 1, history: "2026-01", tasks: 3, habits: 0, goals: 1, closed: "2026-10" });
    expect(steps.every((step) => step.done)).toBe(true);
    expect(steps.map((step) => step.state)).toEqual([
      "08:00–18:00", "2 contas cadastradas.", "Lançamentos desde janeiro de 2026.", "Novembro tem 1 lançamento.", "3 tarefas e 1 meta.", "Outubro fechado.",
    ]);
    expect(steps[1].actions).toEqual([{ label: "Ver as contas", to: "/dinheiro/contas" }]);
    expect(steps[2].actions).toEqual([{ label: "Ver os lançamentos de outubro", to: "/dinheiro/lancamentos?mes=2026-10" }]);
    expect(steps[3].actions).toEqual([{ label: "Ver os lançamentos de novembro", to: "/dinheiro/lancamentos?mes=2026-11" }]);
    expect(startHeadline(steps)).toBe("O primeiro mês está fechado.");
    expect(startSteps({ ...empty, accounts: 1, habits: 2 })[4].state).toBe("2 hábitos.");
    expect(startSteps({ ...empty, tasks: 1, habits: 1, goals: 2 })[4].state).toBe("1 tarefa, 1 hábito e 2 metas.");
  });

  it("o histórico conta qualquer mês antes do atual, não só o anterior", () => {
    const [, , historico] = startSteps({ ...empty, history: "2026-06" });
    expect(historico.done).toBe(true);
    expect(historico.state).toBe("Lançamentos desde junho de 2026.");
    expect(historico.actions).toEqual([{ label: "Ver os lançamentos de junho", to: "/dinheiro/lancamentos?mes=2026-06" }]);
    expect(startSteps({ ...empty, month: "2027-01" })[2].state).toBe("Nenhum lançamento antes de janeiro.");
  });

  it("no começo do mês, sem nada no atual, o fechamento é o do mês anterior", () => {
    const fechamento = (facts: Partial<StartFacts>) => startSteps({ ...empty, ...facts })[5];
    const early = fechamento({ previousTransactions: 30, history: "2026-10" });
    expect(early.actions).toEqual([{ label: "Ir para o fechamento", to: "/mes/2026-10/fechamento" }]);
    expect(early.text).toBe("Revisar os lançamentos de outubro e fechar o mês no Fechamento.");
    expect(fechamento({ previousTransactions: 30, currentTransactions: 2, history: "2026-10" }).actions[0])
      .toEqual({ label: "Ir para o fechamento", to: "/mes/2026-11/fechamento" });
    expect(fechamento({}).actions[0]).toEqual({ label: "Ir para o fechamento", to: "/mes/2026-11/fechamento" });
  });

  it("a manchete diz o próximo passo conforme o avanço", () => {
    const headline = (facts: Partial<StartFacts>) => startHeadline(startSteps({ ...empty, dayWindow: "08:00–18:00", ...facts }));
    expect(headline({ dayWindow: null })).toBe("Comece pelo seu dia.");
    expect(headline({ dayWindow: null, accounts: 1 })).toBe("Comece pelo seu dia.");
    expect(headline({})).toBe("O próximo passo é cadastrar as contas.");
    expect(headline({ accounts: 1 })).toBe("O próximo passo é trazer o histórico.");
    expect(headline({ tasks: 2 })).toBe("O próximo passo é cadastrar as contas.");
    expect(headline({ accounts: 1, history: "2026-09", currentTransactions: 4 })).toBe("O próximo passo é carregar a rotina.");
    expect(headline({ accounts: 1, history: "2026-09", currentTransactions: 4, goals: 1 })).toBe("O próximo passo é fechar o mês.");
    expect(headline({ closed: "2026-10" })).toBe("O primeiro mês está fechado.");
  });
});

describe("carga de rotina", () => {
  it("resume cada aba em texto, sem depender de cor", () => {
    expect(sheetSummary(sheet(4, 1, 2))).toBe("4 novas · 1 já existe · 2 com erro");
    expect(sheetSummary(sheet(1, 2, 0))).toBe("1 nova · 2 já existem");
    expect(sheetSummary(sheet(0, 0, 0))).toBe("Nenhuma linha");
  });

  it("só deixa carregar sem erro e com algo novo", () => {
    expect(canLoad(preview(sheet(3, 0, 0)))).toBe(true);
    expect(canLoad(preview(sheet(3, 0, 1)))).toBe(false);
    expect(canLoad(preview(sheet(0, 2, 0)))).toBe(false);
  });

  it("manchete da prévia diz o erro antes do resto", () => {
    expect(previewHeadline(preview(sheet(3, 0, 1), sheet(0, 0, 2)))).toBe("3 linhas da planilha têm erro.");
    expect(previewHeadline(preview(sheet(3, 0, 1)))).toBe("1 linha da planilha tem erro.");
    expect(previewHeadline(preview(sheet(2, 1, 0), sheet(1, 0, 0)))).toBe("3 linhas prontas para carregar.");
    expect(previewHeadline(preview(sheet(0, 2, 0)))).toBe("Tudo da planilha já está no TomorrowPath.");
    expect(previewHeadline(preview(sheet(0, 0, 0)))).toBe("A planilha não tem linhas para carregar.");
  });

  it("o erro da linha diz a coluna e o motivo", () => {
    expect(rowError({ line: 3, title: "Pão", status: "erro", error: { field: "Prazo", message: "Use hoje ou uma data futura." } }))
      .toBe("Prazo: Use hoje ou uma data futura.");
    expect(rowError({ line: 3, title: "Pão", status: "ok", error: null })).toBe("");
    // A mensagem que já começa pela coluna não repete o nome dela.
    expect(rowError({ line: 2, title: "Ler", status: "erro", error: { field: "Vezes", message: "Vezes não pode passar de A cada (dias)." } }))
      .toBe("Vezes não pode passar de A cada (dias).");
  });

  it("resultado com as contagens", () => {
    const result = { batch_id: 4, areas: 1, tarefas: 5, habitos: 2, metas: 1, ja_existiam: 2 };
    expect(loadedHeadline(result)).toBe("8 itens carregados da planilha.");
    expect(loadedParts(result)).toBe("5 tarefas · 2 hábitos · 1 meta · 1 área nova · 2 já existiam");
    expect(loadedHeadline({ ...result, tarefas: 1, habitos: 0, metas: 0 })).toBe("1 item carregado da planilha.");
    expect(loadedParts({ batch_id: null, areas: 0, tarefas: 0, habitos: 0, metas: 0, ja_existiam: 1 })).toBe("1 já existia");
  });

  it("lista de cargas e o desfazer recusado com a contagem", () => {
    expect(batchLine({ id: 1, created_at: "2026-11-02T17:20:00Z", areas: 0, tarefas: 1, habitos: 0, metas: 2, undone_at: null }))
      .toBe("1 tarefa · 2 metas");
    expect(batchLine({ id: 1, created_at: "2026-11-02T17:20:00Z", areas: 2, tarefas: 0, habitos: 1, metas: 0, undone_at: null }))
      .toBe("1 hábito · 2 áreas novas");
    expect(undoConflict("2 item(ns) da importação mudaram depois da carga. Nada foi apagado.")).toBe("2 itens mudaram depois da carga. Nada foi apagado.");
    expect(undoConflict("1 item(ns) da importação mudaram depois da carga. Nada foi apagado.")).toBe("1 item mudou depois da carga. Nada foi apagado.");
    expect(undoConflict("Outra coisa.")).toBe("Outra coisa.");
  });
});
