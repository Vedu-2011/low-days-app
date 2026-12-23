import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

const Q = "demo=sam";
const ROUTES = ["/", "/start", `/plan?${Q}`, `/plan/print?${Q}`, `/day/2026-12-21?${Q}`, `/share?${Q}`, "/method", "/research", "/data", "/about", "/nope-not-here"];

for (const route of ROUTES) {
  test(`axe: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const res = await new AxeBuilder({ page }).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });

  test(`no sideways scroll: ${route}`, async ({ page }) => {
    await page.goto(route);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
  });
}

test("keyboard path: start → plan → share", async ({ page }) => {
  await page.goto("/start");
  await page.keyboard.press("Tab"); // skip link
  await page.getByLabel("Chemo date", { exact: true }).fill("2026-12-14");
  await page.getByLabel("ZIP code").fill("94110");
  await page.getByLabel("Chemo date", { exact: true }).focus();
  await page.getByLabel("ZIP code").focus();
  await page.getByRole("button", { name: "Show my plan" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/plan\?/);
  await expect(page.getByRole("heading", { name: "Most careful days" })).toBeVisible();
  await page.getByRole("link", { name: "Send to my helper" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/share\?/);
  await page.getByRole("button", { name: "Make a link" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("share-url")).toBeVisible();
});

test("bad ZIP shows a friendly message, not a stack trace", async ({ page }) => {
  await page.goto("/plan?d=2026-12-14&z=00000");
  await expect(page.locator("main")).toContainText(/Let’s fix one thing|ZIP/);
  await expect(page.locator("body")).not.toContainText(/stack|TypeError|at \w+ \(/);
});

test("fever card has the 100.4 call line", async ({ page }) => {
  await page.goto(`/plan?${Q}`);
  await expect(page.locator("body")).toContainText("100.4");
});
