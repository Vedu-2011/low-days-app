import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";

// Runs only against a server started with LD_DATA=live (LD_E2E_LIVE=1).
test.skip(!process.env.LD_E2E_LIVE, "needs a live-data server");

const meta = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public-data/levels/meta.json"), "utf8")) as { asOf: string; newestWeekStart: string };
const Q = "d=2026-12-08&z=94110";
const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

test("demo ZIP 94110 shows the real CDC week from meta.json, not SAMPLE", async ({ page }) => {
  await page.goto(`/plan?${Q}`);
  const main = page.locator("main");
  await expect(main).toContainText(`CDC week of ${shortDate(meta.newestWeekStart)}`);
  await expect(main).not.toContainText("SAMPLE");
  await expect(main).toContainText(shortDate(meta.asOf));
});

test("a day after the newest CDC week says there is no reading yet", async ({ page }) => {
  await page.goto(`/day/2026-12-28?${Q}`);
  await expect(page.locator("main")).toContainText(/No CDC reading for this day/i);
});

for (const route of [`/plan?${Q}`, `/day/2026-12-16?${Q}`]) {
  test(`axe (live): ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const res = await new AxeBuilder({ page }).analyze();
    expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });
}
