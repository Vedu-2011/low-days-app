import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { privateNamesIn } from "../../data/privateNames";

// R3 review fixes (ct3): landmarks, page language, no planner notes, one disclaimer, privacy card first, no nav wrap.
const Q = "demo=sam";

test("Spanish pages have banner and contentinfo landmarks next to the main one", async ({ page }) => {
  await page.goto("/es");
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("banner").getByRole("navigation")).toBeVisible();
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(page.getByRole("main")).toHaveCount(1);
});

test("<html lang> is es on Spanish pages and goes back to en when the reader leaves", async ({ page }) => {
  await page.goto("/es");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await page.getByRole("banner").getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/localhost:3003\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("/es/method prints no planner notes, expert names or raw rule ids", async ({ page }) => {
  await page.goto("/es/method");
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/Planner|Dec 18|EXPERT|ct2 owns|Build must match|expert advice|photo-not-kept|clinic-line|pre-crowds-cdc|fever-night/);
  expect(privateNamesIn(text)).toEqual([]);
  await expect(page.getByText("Decisión de esta app").first()).toBeVisible();
});

test("/es says 'no es consejo médico' once on screen, not twice in a row", async ({ page }) => {
  await page.goto("/es");
  const n = await page.locator(".es-root p", { hasText: "Low Days no es consejo médico" }).count();
  expect(n).toBe(1);
});

test("/es/start: the photo privacy card comes before the file chooser in the page order", async ({ page }) => {
  await page.goto("/es/start");
  const order = await page.evaluate(() => {
    const card = document.querySelector("[data-testid='photo-privacy']");
    const file = document.querySelector("input[type=file]");
    if (!card || !file) return null;
    return Boolean(card.compareDocumentPosition(file) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
  expect(await page.locator("h1").count()).toBe(1);
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "best-practice"]).analyze();
  expect(res.violations.filter((v) => v.id === "heading-order").map((v) => v.nodes[0]?.html)).toEqual([]);
});

test("the Spanish header fits on one row at 375 px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/es");
  const h = await page.getByRole("banner").evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeLessThanOrEqual(80);
});

test("virus levels on the Spanish plan are a list and the most careful days have no run-on commas", async ({ page }) => {
  await page.goto(`/es/plan?${Q}`);
  await expect(page.locator("ul.chips li").first()).toBeVisible();
  const h = await page.locator("#mc").innerText();
  expect(h).not.toMatch(/,/);
});

test("Spanish warm-clothes line says gloves are for the freezer", async ({ page }) => {
  await page.goto("/es/method");
  await expect(page.getByText("Use guantes al sacar cosas del congelador").first()).toBeVisible();
});
