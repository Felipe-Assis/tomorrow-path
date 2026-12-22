import type { Page, Route } from "@playwright/test";
import { test, expect } from "./fixtures";

// Segura o código de uma tela ou uma resposta até o teste liberar.
async function segura(page: Page, asset: RegExp, segue = (route: Route) => route.continue()) {
  let solta = () => {};
  const presa = new Promise<void>((resolve) => { solta = resolve; });
  await page.route(asset, async (route) => { await presa; await segue(route); });
  return solta;
}

test("a Semana que termina de carregar não fecha o Anotar aberto durante a espera", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Semana-[\w-]+\.js$/);
  try {
    await page.goto("/hoje");
    const gatilho = page.getByRole("button", { name: "Anotar", exact: true });
    await expect(gatilho).toBeVisible();
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    // O endereço já mudou, mas o Hoje continua na tela: o botão usado aqui sai junto com ele.
    await expect(page.locator(".headline__action")).toBeVisible();
    await gatilho.click();
    const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
    const campo = folha.getByLabel("Tarefa", { exact: true });
    await campo.fill("Rascunho fictício da Semana");
    await folha.getByRole("button", { name: "Amanhã", exact: true }).click();
    await campo.focus();

    solta();
    await expect(page.locator(".semana-next")).toBeVisible();
    await expect(folha).toBeVisible();
    await expect(campo).toHaveValue("Rascunho fictício da Semana");
    await expect(folha.getByRole("button", { name: "Amanhã", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(campo).toBeFocused();

    // Fechar descarta o rascunho e leva o foco ao Anotar da tela nova.
    await page.keyboard.press("Escape");
    await expect(folha).not.toBeVisible();
    await expect(gatilho).toBeFocused();
    await gatilho.click();
    await expect(campo).toHaveValue("");

    // Com a tela já no lugar, sair dela continua fechando a folha.
    await campo.fill("Rascunho que some ao voltar");
    await page.goBack();
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(folha).not.toBeVisible();
    await gatilho.click();
    await expect(campo).toHaveValue("");
  } finally {
    solta();
  }
});

test("o Mês que termina de carregar não fecha o Anotar aberto pelo atalho durante a espera", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Calendario-[\w-]+\.js$/);
  try {
    await page.goto("/hoje");
    await expect(page.locator(".headline__action")).toBeVisible();
    const mes = page.getByRole("link", { name: "Mês", exact: true }).filter({ visible: true }).first();
    await mes.click();
    await expect(page).toHaveURL(/\/mes\/\d{4}-\d{2}$/);
    // O redirecionamento de /mes já desmontou o Hoje, e o calendário ainda não chegou.
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(0);
    await expect(mes).toBeFocused();
    await page.keyboard.press("n");
    const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
    const campo = folha.getByLabel("Tarefa", { exact: true });
    await expect(campo).toBeFocused();
    await page.keyboard.insertText("Rascunho fictício do Mês");

    solta();
    await expect(page.locator(".calendar__controls")).toBeVisible();
    await expect(folha).toBeVisible();
    await expect(campo).toHaveValue("Rascunho fictício do Mês");
    await expect(campo).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(folha).not.toBeVisible();
    await expect(mes).toBeFocused();
  } finally {
    solta();
  }
});

test("a confirmação de quem guardou durante a espera não segue para a tela que chega", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Semana-[\w-]+\.js$/);
  try {
    await page.route("**/api/time/tasks", (route) => route.request().method() === "POST"
      ? route.fulfill({ status: 201, json: {} }) : route.continue());
    await page.goto("/hoje");
    const gatilho = page.getByRole("button", { name: "Anotar", exact: true });
    await expect(gatilho).toBeVisible();
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    await gatilho.click();
    const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
    await folha.getByLabel("Tarefa", { exact: true }).fill("Tarefa fictícia da espera");
    await folha.getByRole("button", { name: "Guardar tarefa" }).click();
    const aviso = page.locator(".quick-capture__bar [role=status]");
    await expect(aviso).toHaveText("Tarefa guardada.");
    solta();
    await expect(page.locator(".semana-next")).toBeVisible();
    await expect(aviso).toHaveText("");
  } finally {
    solta();
  }
});

for (const destino of ["/hoje", "/comecar"]) {
  test(`o redirecionamento da raiz para ${destino} não apaga o que a pessoa está anotando`, async ({ page }) => {
    // Relógio parado: a raiz só decide quando o teste liberar a leitura ou passar o limite de espera dela.
    await page.clock.install({ time: new Date("2026-10-26T12:00:00Z") });
    await page.clock.pauseAt(new Date("2026-10-26T12:00:01Z"));
    const vazia = { items: [], total: 0, limit: 1, offset: 0, oldest_competence_month: null };
    await page.route(/\/api\/(money\/accounts|goals)$/, (route) => route.fulfill({ json: [] }));
    await page.route(/\/api\/(money\/transactions|time\/tasks)\?limit=1$/, (route) => route.fulfill({ json: vazia }));
    await page.route(/\/api\/time\/habits$/, (route) => route.fulfill({ json: { date: "2026-10-26", habits: [] } }));
    const solta = await segura(page, /\/api\/goals$/, (route) => route.fallback());
    try {
      await page.goto("/");
      const gatilho = page.getByRole("button", { name: "Anotar", exact: true });
      await gatilho.click();
      const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
      const campo = folha.getByLabel("Tarefa", { exact: true });
      await campo.fill("Rascunho fictício da raiz");
      await expect(page.getByText("Abrindo o TomorrowPath…")).toBeVisible();
      await expect(page).toHaveURL(/\/$/);

      if (destino === "/hoje") await page.clock.runFor(3000);
      else solta();
      await expect(page).toHaveURL(new RegExp(`${destino}$`));
      await expect(page.getByRole("heading", { level: 1, includeHidden: true })).toBeVisible();
      await expect(folha).toBeVisible();
      await expect(campo).toHaveValue("Rascunho fictício da raiz");
      await expect(campo).toBeFocused();

      // No Hoje o botão da abertura já saiu: o foco vai para o Anotar que está na tela.
      await page.keyboard.press("Escape");
      await expect(folha).not.toBeVisible();
      await expect(gatilho).toBeFocused();
    } finally {
      solta();
    }
  });
}

test("Voltar durante a espera descarta o rascunho; Avançar e anotar até a tela chegar preserva", async ({ page }) => {
  const solta = await segura(page, /\/assets\/Semana-[\w-]+\.js$/);
  try {
    await page.goto("/hoje");
    const gatilho = page.getByRole("button", { name: "Anotar", exact: true });
    await expect(gatilho).toBeVisible();
    await page.keyboard.press("2");
    await expect(page).toHaveURL(/\/semana$/);
    await gatilho.click();
    const folha = page.getByRole("dialog", { name: "Anotar tarefa" });
    const campo = folha.getByLabel("Tarefa", { exact: true });
    await campo.fill("Rascunho que some ao voltar");
    await page.goBack();
    await expect(page).toHaveURL(/\/hoje$/);
    await expect(folha).not.toBeVisible();
    await expect(gatilho).toBeFocused();

    await page.goForward();
    await expect(page).toHaveURL(/\/semana$/);
    await gatilho.click();
    await expect(campo).toHaveValue("");
    await campo.fill("Rascunho fictício ao avançar");
    solta();
    await expect(page.locator(".semana-next")).toBeVisible();
    await expect(folha).toBeVisible();
    await expect(campo).toHaveValue("Rascunho fictício ao avançar");
    await expect(campo).toBeFocused();
  } finally {
    solta();
  }
});
