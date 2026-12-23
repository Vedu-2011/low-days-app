import { type Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { bannedHits } from "../banned-en";

// Expert feedback, Dec 22 2026 (an oncology nurse): serious infections happen
// OUTSIDE the usual low-count days, so no page, day or state may read as safe, and the always line must be on every plan view.
const ALWAYS = "Serious infections can happen on any day, not only the marked ones. Fever 100.4°F (38°C) or higher, chills, or feeling very unwell: call your care team now, day or night.";
const Q = "d=2026-12-14&z=94110&o=no"; // chemo Dec 14: Dec 21–26 are usual low-count days; Dec 19 is not marked
const QUIET = "d=2026-11-20&z=94110&o=no"; // a long stretch of unmarked days
const SAM = "demo=sam"; // low-count days with no virus reading yet

const text = (page: Page) => page.locator("body").innerText();

const PLAN_VIEWS = [`/plan?${Q}`, `/plan?${SAM}`, `/plan?${QUIET}`, `/day/2026-12-19?${Q}`, `/day/2026-12-18?d=2026-12-18&z=94110&o=no`, `/day/2026-12-22?${Q}`, `/plan/print?${Q}`, `/plan/helpers?${SAM}`, `/plan/helpers?${QUIET}`, `/plan/questions?${Q}`];

test("the always line is visible on every plan view, in the same words", async ({ page }) => {
  for (const r of PLAN_VIEWS) {
    await page.goto(r);
    const line = page.getByTestId("always-line").first();
    await expect(line, r).toBeVisible();
    await expect(line, r).toHaveText(ALWAYS);
  }
});

test("the always line is near the top, before the first week of days (not only at the bottom)", async ({ page }) => {
  await page.goto(`/plan?${Q}`);
  const line = await page.getByTestId("always-line").first().boundingBox();
  const firstDay = await page.locator("a.row").first().boundingBox();
  expect(line!.y).toBeLessThan(firstDay!.y);
  expect(line!.y).toBeLessThan(500);
});

test("no plan view, page or day state tells someone a day is safe", async ({ page }) => {
  const pages = [...PLAN_VIEWS, "/", "/start", "/about", "/method", "/data", "/research", "/offline", `/share?${Q}`, "/this-page-does-not-exist"];
  for (const r of pages) {
    await page.goto(r);
    if (r.startsWith("/research") || r.startsWith("/data")) await page.waitForLoadState("networkidle");
    expect(bannedHits(await text(page)), r).toEqual([]);
  }
});

test("an unmarked day says what it is (not one of the usual low-count days) and still carries the always line", async ({ page }) => {
  // The sample has no reading for a week that is not over, so this day has no virus level either.
  await page.goto(`/day/2026-12-19?${Q}`);
  const body = await text(page);
  expect(body).toContain("Not one of your usual low-count days on this calendar. Serious infections can still happen on any day.");
  expect(body).not.toMatch(/Nothing marked|Nothing special|does not mean you are/);
  await expect(page.getByTestId("always-line").first()).toHaveText(ALWAYS);
  await page.goto(`/plan?${Q}`);
  const row = page.locator("a.row", { hasText: "Sat" }).first();
  await expect(row).toContainText("Not one of your usual low-count days on this calendar.");
});

test("virus levels Low and Very Low read 'lower', and say it is not a promise", async ({ page }) => {
  // The sample's newest finished week has RSV Low; find any page that shows it.
  const found: string[] = [];
  for (const r of [`/plan?${SAM}`, `/plan?${Q}`, `/plan?${QUIET}`, "/plan?d=2026-12-01&z=94110&o=no"]) {
    await page.goto(r);
    const body = await text(page);
    expect(body, r).not.toMatch(/\b(Flu|COVID|RSV): (Very )?Low\b/);
    if (/(Flu|COVID|RSV): lower \(CDC: (Very )?Low\)/.test(body)) { found.push(r); expect(body, r).toContain("You can still catch a germ on any day."); }
  }
  expect(found.length, "at least one page must render a lower level").toBeGreaterThan(0);
});

test("the helper view (opened from a share link) shows the always line and no safe words", async ({ page, browser }) => {
  await page.goto(`/share?${Q}`);
  await page.getByRole("button", { name: "Make a link" }).click();
  const href = (await page.getByTestId("share-url").getAttribute("href")) ?? "";
  const context = await browser.newContext({ viewport: page.viewportSize() ?? { width: 375, height: 800 } });
  const helper = await context.newPage();
  await helper.goto(href);
  await expect(helper.getByRole("heading", { level: 1 })).toHaveText("You’re helping someone through chemo");
  await expect(helper.getByTestId("always-line").first()).toHaveText(ALWAYS);
  expect(bannedHits(await text(helper))).toEqual([]);
  await context.close();
});

test("the calendar reminder file carries the always line", async ({ page }) => {
  await page.goto(`/plan?${SAM}`);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Add to my calendar" }).click()]);
  const path = await download.path();
  const fs = await import("node:fs");
  const ics = fs.readFileSync(path!, "utf8").replace(/\r\n /g, "").replace(/\\n/g, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";");
  expect(ics).toContain(ALWAYS);
  expect(bannedHits(ics)).toEqual([]);
});

test("the home page and the install files do not say a day is safe", async ({ page, request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).text();
  expect(bannedHits(manifest)).toEqual([]);
  await page.goto("/");
  const meta = await page.evaluate(() => [...document.querySelectorAll("meta[name=description],meta[property^='og:'],meta[name^='twitter:'],title")].map((m) => m.getAttribute("content") ?? m.textContent ?? "").join("\n"));
  expect(meta.length).toBeGreaterThan(20);
  expect(bannedHits(meta)).toEqual([]);
  const alts = await page.evaluate(() => [...document.querySelectorAll("img[alt],[aria-label]")].map((e) => e.getAttribute("alt") ?? e.getAttribute("aria-label") ?? "").join("\n"));
  expect(bannedHits(alts)).toEqual([]);
});
