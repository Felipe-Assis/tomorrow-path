// Falhas de HTTP viram console.error no navegador; por isso fora do guard de ajustes.spec.ts.
import { test, expect } from "@playwright/test";

const band = { folder: "C:/Sync/Gadgetbridge-export", device_id: null, devices_seen: [], status: "ok", last_success_at: "2026-10-26T11:00:00Z", last_error_code: null, unreadable_file_date: null, last_night_date: "2026-10-26", last_batch: null };

test("Pulseira confirma o que salvou e aponta o campo da pasta quando a pasta é recusada", async ({ page }) => {
  let mode: "ok" | "pasta" | "servidor" = "ok";
  await page.route("**/api/time/band", async route => {
    if (route.request().method() !== "PUT") return route.fulfill({ json: band });
    if (mode === "pasta") return route.fulfill({ status: 422, json: { code: "band_folder", message: "Escolha uma pasta deste PC, com o caminho completo." } });
    if (mode === "servidor") return route.fulfill({ status: 500, json: { code: "internal", message: "Erro." } });
    return route.fulfill({ json: band });
  });
  await page.goto("/ajustes/pulseira");
  await expect(page.getByRole("heading", { name: "Pulseira", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Pulseira salva." })).toBeVisible();

  mode = "pasta";
  const folder = page.getByLabel("Pasta do Gadgetbridge");
  await folder.fill("relativa");
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  await expect(folder).toHaveAttribute("aria-invalid", "true");
  await expect(folder).toBeFocused();
  await expect(page.getByText("Pulseira salva.")).toHaveCount(0);
  await expect(folder).toHaveAttribute("aria-describedby", /band-folder-error/);
  await expect(page.locator("#band-folder-error")).toHaveText("Escolha uma pasta deste PC, com o caminho completo.");

  mode = "servidor";
  await page.getByRole("button", { name: "Salvar pulseira" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Não foi possível concluir. Tente de novo." })).toBeVisible();
  await expect(folder).not.toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Escolha uma pasta deste PC, com o caminho completo.")).toHaveCount(0);
});
