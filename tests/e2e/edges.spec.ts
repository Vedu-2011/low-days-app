import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// R3 edge states. Made-up patients only. LD_TODAY=2026-12-18.
const THREE = "d1=2026-12-01&d2=2026-12-08&d3=2026-12-12&z=94110&x=FOLFOX";
const live = !!process.env.LD_E2E_LIVE;

test("a ZIP that matches nothing sends the person back with their dates and drugs still filled in", async ({ page }) => {
  await page.goto("/plan?d1=2026-12-08&d2=2026-12-29&z=12345&x=FOLFOX&o=yes&w=5-9");
  await expect(page).toHaveURL(/\/start\?error=/);
  await expect(page.locator(".err")).toContainText("can't find that ZIP code");
  await expect(page.locator("#d1")).toHaveValue("2026-12-08");
  await expect(page.locator("#d2")).toHaveValue("2026-12-29");
  await expect(page.locator("#z")).toHaveValue("12345");
  // The ZIP field is flagged, linked to the message and has focus.
  await expect(page.locator("#z")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#z")).toHaveAttribute("aria-describedby", "start-error");
  await expect(page.locator("#z")).toBeFocused();
  await expect(page.locator("#x")).toHaveValue("FOLFOX");
  await expect(page.locator("#w")).toHaveValue("5-9");
  await expect(page.getByLabel("Yes", { exact: true })).toBeChecked();
});

test("the Spanish form keeps what was typed too", async ({ page }) => {
  await page.goto("/es/plan?d=2026-12-08&z=12345");
  await expect(page).toHaveURL(/\/es\/start\?error=/);
  await expect(page.locator("#d1")).toHaveValue("2026-12-08");
  await expect(page.locator("#z")).toHaveValue("12345");
});

test("the start page tells people who take chemo as pills which date to type", async ({ page }) => {
  await page.goto("/start");
  await expect(page.locator("main")).toContainText("Chemo as pills? Use the first day of each round.");
});

test("three overlapping chemo dates: the day page counts from the chemo that made it a low day", async ({ page }) => {
  await page.goto(`/day/2026-12-18?${THREE}`);
  await expect(page.locator("main")).toContainText("Day 10 after chemo");
  await expect(page.locator("main")).not.toContainText("Day 6 after chemo");
  await page.goto(`/plan?${THREE}`);
  await expect(page.locator("main")).toContainText("Day 10");
  const res = await new AxeBuilder({ page }).analyze();
  expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
});

test("oral chemo (capecitabine) still gets a plan, with the usual 7 to 12 days and no crash", async ({ page }) => {
  await page.goto("/plan?d=2026-12-08&z=94110&x=capecitabine");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("main")).toContainText("Low counts");
  await expect(page.locator("body")).not.toContainText(/TypeError|stack/i);
});

test.describe("live data only", () => {
  test.skip(!live, "needs a live-data server");

  test("a county with no sewer test site shows the state level and says so", async ({ page }) => {
    await page.goto("/plan?d=2026-12-08&z=12025");
    await expect(page.locator("main")).toContainText("Fulton County, NY");
    await expect(page.locator("main")).toContainText("State level");
    await expect(page.locator("main")).toContainText(/no sewer test site/i);
  });

  test("a place CDC cannot read at all (North Dakota) says it can't tell, never invents a level", async ({ page }) => {
    await page.goto("/plan?d=2026-12-08&z=58102");
    await expect(page.locator("main")).toContainText("Flu: Can’t tell");
    await expect(page.locator("main")).toContainText("CDC has no wastewater reading for your area yet.");
    await page.goto("/day/2026-12-18?d=2026-12-08&z=58102");
    await expect(page.locator("h2").first()).toHaveText("Low counts");
    await page.goto("/plan?d=2026-12-08&z=58102");
    const res = await new AxeBuilder({ page }).analyze();
    expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  });

  test("Puerto Rico (no county file) also says it can't tell", async ({ page }) => {
    await page.goto("/plan?d=2026-12-08&z=00901");
    await expect(page.locator("main")).toContainText("COVID: Can’t tell");
  });
});

test("plan page: most-careful block is an h2 with a clean date range, day page title has the date", async ({ page }) => {
  await page.goto("/plan?demo=sam");
  await expect(page.getByRole("heading", { level: 2, name: /Most careful days/ })).toBeVisible();
  const h = await page.getByRole("heading", { level: 2, name: /Most careful days/ }).innerText();
  expect(h).not.toMatch(/\d,\s/);
  const firstRow = page.locator("a.row").first();
  await firstRow.click();
  await expect(page).toHaveTitle(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), [A-Z][a-z]+ \d{1,2} · My plan · Low Days$/);
});
