import base from "C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/2.1-google-agenda/frontend/playwright.config";
export default {
  ...base,
  testDir: ".",
  testMatch: "2.1-design-probe.spec.ts",
  outputDir: "./2.1-design-probe-results",
  globalTeardown: "C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/2.1-google-agenda/frontend/e2e/cleanup.ts",
  webServer: { ...base.webServer, cwd: "C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/2.1-google-agenda" },
};
