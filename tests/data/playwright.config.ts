import { defineConfig } from "@playwright/test";

// ct2's own port (3051) so it never fights ct1's lead server on 3050.
// Run: npx playwright test -c tests/data/playwright.config.ts
const PORT = Number(process.env.CT2_PORT ?? 3051);
export default defineConfig({
  // CT2_TESTDIR=../e2e runs the shared site tests against this worktree on 3051 as well.
  testDir: process.env.CT2_TESTDIR ?? ".",
  testMatch: /.*\.spec\.ts/,
  timeout: 30_000,
  workers: 2,
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [
    { name: "phone-375", use: { viewport: { width: 375, height: 800 } } },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `LD_DATA=sample LD_TODAY=2026-12-18 npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
    cwd: "../..",
  },
});
