// R3 phone pass: iPhone SE + Pixel viewports (Chromium with phone size, touch and pixel ratio).
// Run: LD_DATA=live LD_TODAY=2026-12-18 npx next build && npx playwright test -c tests/phone/playwright.config.ts
import { defineConfig } from "@playwright/test";
import path from "node:path";

export default defineConfig({
  testDir: path.resolve(__dirname),
  testMatch: /.*\.spec\.ts/,
  timeout: 45_000,
  workers: 2,
  use: { baseURL: "http://localhost:3050" },
  projects: [
    { name: "iphone-se", use: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: "pixel-7", use: { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: "LD_DATA=live LD_TODAY=2026-12-18 npx next start -p 3050",
    cwd: path.resolve(__dirname, "../.."), url: "http://localhost:3050", reuseExistingServer: true, timeout: 60_000,
  },
});
