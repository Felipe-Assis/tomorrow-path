import { test as base, expect } from "@playwright/test";

export const test = base.extend<{ guard: void }>({
  guard: [async ({ context, baseURL }, use) => {
    const violations: string[] = [];
    const origin = new URL(baseURL!).origin;
    await context.route("**/*", async (route) => {
      if (new URL(route.request().url()).origin !== origin) {
        violations.push("Requisição externa bloqueada.");
        await route.abort();
      } else await route.continue();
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
    expect(violations).toEqual([]);
  }, { auto: true }],
});
export { expect };
