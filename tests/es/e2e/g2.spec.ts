import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The Spanish first screen now carries the same bold claim and hospital line as the English one (strings: lib/i18n/actions-es.ts).
test("/es: the claim says 'x de cada 10', stays in Spanish, one h1, axe clean, no sideways scroll", async ({ page }) => {
  await page.goto("/es");
  const claim = page.getByTestId("claim");
  await expect(claim).toBeVisible();
  await expect(claim).toContainText(/\d+ de cada 10/);
  await expect(claim).not.toContainText(/\bin 10\b/);
  await expect(page.getByText(/hospitalizaciones en EE\. UU\. en 2012/)).toBeVisible();
  await expect(page.getByText("aviso, no una predicción", { exact: false }).first()).toBeVisible();
  expect(await page.locator("h1").count()).toBe(1);
  const res = await new AxeBuilder({ page }).analyze();
  expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // The "how I got this number" link stays on the Spanish site.
  await expect(page.getByRole("link", { name: "Cómo obtuve este número" })).toHaveAttribute("href", "/es/research");
});
