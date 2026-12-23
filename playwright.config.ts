import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  workers: 2,
  use: { baseURL: process.env.LD_E2E_URL ?? "http://localhost:3050" },
  projects: [
    { name: "phone-375", use: { viewport: { width: 375, height: 800 } } },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: "LD_DATA=sample LD_TODAY=2026-12-18 npx next start -p 3050", url: "http://localhost:3050", reuseExistingServer: true, timeout: 60_000 },
});
