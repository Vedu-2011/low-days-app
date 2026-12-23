import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The server runs with ANTHROPIC_API_KEY unset (see playwright.config.ts): typing works, photos say "type your dates".
// Each test gets its own fake client address so the per-IP rate limit never bleeds between tests.
let n = 0;
test.beforeEach(async ({ context }, info) => {
  n += 1;
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${(n % 250) + 1}`, "x-test": info.project.name });
});

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function noSeriousAxe(page: Page) {
  const res = await new AxeBuilder({ page }).analyze();
  const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
}

test("start page shows the reader and the photo privacy card, axe clean", async ({ page }) => {
  await page.goto("/start");
  await expect(page.getByRole("heading", { name: "Add your dates from a photo" })).toBeVisible();
  const card = page.getByTestId("photo-privacy");
  await expect(card).toContainText("sent once to an AI reader");
  await expect(card).toContainText("do not save it");
  await noSeriousAxe(page);
});

test("paste text → Please check these dates → use → plan", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Or paste your dates here").fill("FOLFOX every 2 weeks\nDec 15 2026\nDec 29 2026");
  await page.getByRole("button", { name: "Read my dates" }).click();
  const review = page.getByTestId("reader-review");
  await expect(review.getByRole("heading", { name: "Please check these dates" })).toBeVisible();
  await expect(page.getByLabel("Chemo day 1")).toHaveValue("2026-12-15");
  await expect(page.getByLabel("Chemo day 2")).toHaveValue("2026-12-29");
  await noSeriousAxe(page);
  await page.getByLabel("Chemo day 2").fill("2026-12-30"); // the person can fix a date
  await page.getByRole("button", { name: "Use these dates" }).click();
  await expect(page.getByLabel("Chemo date", { exact: true })).toHaveValue("2026-12-15");
  await expect(page.getByLabel("Next chemo date (if you know it)")).toHaveValue("2026-12-30");
  await page.getByLabel("ZIP code").fill("94110");
  await page.getByRole("button", { name: "Show my plan" }).click();
  await expect(page).toHaveURL(/\/plan\?/);
  await expect(page.locator("h1").first()).toBeVisible();
});

test("a photo with no key says 'type your dates' and the form still works", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Choose a photo or PDF").setInputFiles({ name: "cal.png", mimeType: "image/png", buffer: PNG });
  await expect(page.locator("p.err[role=alert]")).toContainText(/type your dates/i);
  await noSeriousAxe(page);
  await page.getByLabel("Chemo date", { exact: true }).fill("2026-12-14");
  await page.getByLabel("ZIP code").fill("94110");
  await page.getByRole("button", { name: "Show my plan" }).click();
  await expect(page).toHaveURL(/\/plan\?/);
});

test("a recipe is not a calendar", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Or paste your dates here").fill("Pancakes: 2 cups flour, 1 egg, 1 cup milk. Mix and fry. Serves 4.");
  await page.getByRole("button", { name: "Read my dates" }).click();
  await expect(page.locator("p.err[role=alert]")).toContainText(/chemo|type your dates/i);
  await expect(page.getByTestId("reader-review")).toHaveCount(0);
});

test("a wrong file type is turned away kindly", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Choose a photo or PDF").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not really a picture") });
  await expect(page.locator("p.err[role=alert]")).toContainText(/PNG or JPG/);
});

test("too many tries from one address get a friendly wait message", async ({ page, request }) => {
  const headers = { "x-forwarded-for": "192.0.2.77", "content-type": "application/json" };
  let last = 200;
  for (let i = 0; i < 12; i++) {
    const r = await request.post("/api/read-calendar", { headers, data: { text: "carboplatin Dec 15 2026" } });
    last = r.status();
  }
  expect(last).toBe(429);
  const again = await request.post("/api/read-calendar", { headers, data: { text: "carboplatin Dec 15 2026" } });
  expect((await again.json()).message).toMatch(/type your dates/i);
  void page;
});

test("no sideways scroll on /start with the review open", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Or paste your dates here").fill("FOLFOX\nDec 15 2026");
  await page.getByRole("button", { name: "Read my dates" }).click();
  await expect(page.getByTestId("reader-review")).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
});

test("a fever note and the care team's low days come through to the review and the form", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Or paste your dates here").fill("FOLFOX\nDec 1 2026\nDec 15 2026\nMy care team said my low days are day 5 to day 9.\nDec 17: temp 101.2 tonight");
  await page.getByRole("button", { name: "Read my dates" }).click();
  await expect(page.getByTestId("reader-review")).toContainText("Call your care team now");
  await expect(page.getByRole("heading", { name: "Please check these dates" })).toBeFocused();
  await page.getByRole("button", { name: "Use these dates" }).click();
  await page.locator("summary").click();
  await expect(page.locator("#w")).toHaveValue("5-9");
});

test("Enter inside a review date does not send the page's form", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Or paste your dates here").fill("FOLFOX\nDec 15 2026");
  await page.getByRole("button", { name: "Read my dates" }).click();
  await page.getByLabel("Chemo day 1").press("Enter");
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByTestId("reader-review")).toBeVisible();
});

test("more than 3 dates: the ones that matter are shown and the page says so", async ({ page }) => {
  await page.goto("/start");
  await page.getByLabel("Or paste your dates here").fill("FOLFOX\nNov 2 2026\nNov 16 2026\nNov 30 2026\nDec 14 2026\nDec 28 2026\nJan 11 2027");
  await page.getByRole("button", { name: "Read my dates" }).click();
  await expect(page.getByTestId("reader-review")).toContainText("more dates than the form holds");
  await expect(page.getByLabel("Chemo day 1")).toHaveValue("2026-12-14");
  await expect(page.getByLabel("Chemo day 3")).toHaveValue("2027-01-11");
  await expect(page.getByLabel("Chemo day 4")).toHaveCount(0);
});
