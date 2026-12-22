import { test as base, expect } from "@playwright/test";
import { limitAssets } from "./asset-limit";

export const test = base.extend<{ guard: void }>({
  guard: [async ({ context, baseURL }, use, info) => {
    const violations: string[] = [];
    const origin = new URL(baseURL!).origin;
    const assets = process.env.TOMORROW_PATH_E2E_LIMIT_ASSETS === "1" ? limitAssets(context) : undefined;
    await context.route("**/*", async (route) => {
      if (new URL(route.request().url()).origin !== origin) {
        violations.push("Requisição externa bloqueada.");
        await route.abort();
      } else if (assets) await assets.send(route);
      else await route.continue();
    });
    await context.routeWebSocket("**/*", (socket) => {
      violations.push("WebSocket não previsto no esqueleto.");
      socket.close();
    });
    context.on("page", (page) => {
      page.on("console", (message) => { if (message.type() === "error") violations.push(`console.error: ${message.text()} (${message.location().url})`); });
      page.on("pageerror", () => violations.push("pageerror"));
    });
    await use();
    if (assets) info.annotations.push({ type: "limite de assets", description: assets.summary() });
    expect(violations).toEqual([]);
  }, { auto: true }],
});
export { expect };
