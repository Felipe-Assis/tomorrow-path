import AxeBuilder from "@axe-core/playwright";
import { test, expect } from "./fixtures";

const ready = {
  draft: { status: "pronto", frases: ["Foram 15 tarefas feitas.", "Saíram R$ 1.751,23 nesta semana.", "A leitura segue no ritmo."], sugestoes: [{ texto: "Rever a próxima semana.", acao: "mover_tarefa" }], gerado_em: "2026-10-25T08:04:00-03:00", message: null },
  enabled: true, digest: "a".repeat(64), pending: false, busy: false,
};

for (const [route, api] of [["/semana?inicio=2026-10-19", "semana/2026-10-19"], ["/mes/2026-10/fechamento", "mes/2026-10"]]) {
  for (const theme of ["light", "dark"]) {
    test(`Rascunho do Claude é conferido e só usado por toque (${route}, ${theme})`, async ({ page }, info) => {
      let mutations = 0;
      await page.route("**/api/settings", async intercepted => {
        const response = await intercepted.fetch();
        await intercepted.fulfill({ json: { ...await response.json(), theme } });
      });
      await page.route(`**/api/reviews/${api}`, intercepted => intercepted.fulfill({ json: ready }));
      await page.route(`**/api/reviews/${api}/use`, async intercepted => {
        mutations++;
        expect(intercepted.request().postDataJSON()).toEqual({ digest: ready.digest });
        await intercepted.fulfill({ json: { ...ready, draft: { ...ready.draft, status: "usado" } } });
      });
      await page.goto(route);
      const section = page.getByRole("region", { name: "Rascunho do Claude", exact: true });
      await expect(section).toContainText("Os números foram conferidos.");
      await expect(section).toContainText("Foram 15 tarefas feitas.");
      expect(mutations).toBe(0);
      await section.getByRole("button", { name: "Usar como ponto de partida", exact: true }).click();
      expect(mutations).toBe(1);
      await expect(section.getByLabel("Seu ponto de partida")).toHaveValue(/15 tarefas/);
      expect((await new AxeBuilder({ page }).include(".rascunho").analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await section.screenshot({ path: info.outputPath(`rascunho-${theme}.png`) });
    });
  }
}

test("Número divergente descarta o texto e oferece preparar de novo", async ({ page }) => {
  await page.route("**/api/reviews/semana/*", route => route.fulfill({ json: { ...ready, pending: true, digest: null, draft: { status: "invalido", frases: [], sugestoes: [], gerado_em: null, message: "O rascunho da revisão tinha um número que não confere. Ele foi descartado." } } }));
  await page.goto("/semana?inicio=2026-10-19");
  const section = page.getByRole("region", { name: "Rascunho do Claude", exact: true });
  await expect(section).toContainText("tinha um número que não confere");
  await expect(section).not.toContainText("1.751,23");
  await expect(section.getByRole("button", { name: "Preparar agora", exact: true })).toBeVisible();
});

test("Usar o rascunho preenche a resposta sem gravar a revisão", async ({ page }) => {
  let saves = 0;
  await page.route("**/api/rituals/weeks/*", async route => {
    if (route.request().method() === "PUT") saves++;
    await route.fallback();
  });
  await page.route("**/api/reviews/semana/2026-10-19", route => route.fulfill({ json: ready }));
  await page.route("**/api/reviews/semana/2026-10-19/use", route => route.fulfill({ json: { ...ready, draft: { ...ready.draft, status: "usado" } } }));
  await page.goto("/semana?inicio=2026-10-19&etapa=rever");
  const section = page.getByRole("region", { name: "Rascunho do Claude", exact: true });
  await section.getByRole("button", { name: "Usar como ponto de partida" }).click();
  await expect(page.getByLabel("O que fica desta semana (opcional)")).toHaveValue(/15 tarefas/);
  expect(saves).toBe(0);
});
