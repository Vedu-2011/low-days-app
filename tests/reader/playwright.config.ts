// ct3's own config (port 3003) so the shared playwright.config.ts (3050) is untouched.
// Run: npx next build && npx playwright test -c tests/reader/playwright.config.ts
import { defineConfig } from "@playwright/test";
import path from "node:path";

export default defineConfig({
  testDir: path.resolve(__dirname, "e2e"),
  timeout: 30_000,
  workers: 2,
  use: { baseURL: "http://localhost:3003" },
  projects: [
    { name: "phone-375", use: { viewport: { width: 375, height: 800 } } },
    { name: "desktop-1440", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "env -u ANTHROPIC_API_KEY LD_DATA=sample LD_TODAY=2026-12-18 npx next start -p 3003",
    cwd: path.resolve(__dirname, "../.."), url: "http://localhost:3003", reuseExistingServer: false, timeout: 60_000,
  },
});
