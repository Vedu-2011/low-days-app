import { test, expect } from "./fixtures";
import { privateNamesIn } from "../data/privateNames";

// R3 ct1 fixes. Made-up patient (Sam). LD_TODAY=2026-12-18.

test("/method shows no planner notes and no expert name", async ({ page }) => {
  await page.goto("/method");
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/Planner|EXPERT|ct2 owns|permission to quote/i);
  expect(privateNamesIn(text)).toEqual([]);
  await expect(page.getByText("A choice made for this app").first()).toBeVisible();
});

test("/start: the photo privacy words come before the photo chooser, and step headings sit inside their cards", async ({ page }) => {
  await page.goto("/start");
  const order = await page.evaluate(() => {
    const priv = document.querySelector('[data-testid="photo-privacy"]')!;
    const file = document.querySelector('input[type="file"]')!;
    return priv.compareDocumentPosition(file) & Node.DOCUMENT_POSITION_FOLLOWING;
  });
  expect(order).toBeTruthy();
  const gap = await page.evaluate(() => {
    const fs = document.querySelector("fieldset.card")!.getBoundingClientRect();
    const lg = document.querySelector("fieldset.card legend")!.getBoundingClientRect();
    return lg.top - fs.top;
  });
  expect(gap).toBeGreaterThanOrEqual(12);
});

test("plan: each day link says the full weekday and month out loud", async ({ page }) => {
  await page.goto("/plan?demo=sam");
  const link = page.getByRole("link", { name: /Monday, December 21/ }).first();
  await expect(link).toBeVisible();
});

test("print sheet: has the virus line with the CDC week and fits two pages", async ({ page, browserName }, info) => {
  test.skip(info.project.name !== "desktop-1440" || browserName !== "chromium", "pdf is a chromium print");
  await page.goto("/plan/print?demo=sam");
  await expect(page.getByTestId("print-virus-line")).toContainText(/CDC week of/);
  await expect(page.getByTestId("print-virus-line")).toContainText(/Flu/);
  const pdf = await page.pdf({ format: "Letter", printBackground: false });
  const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  expect(pages).toBeLessThanOrEqual(2);
});

test("home: one 'not medical advice' sentence, and the sample card is short", async ({ page }) => {
  await page.goto("/");
  expect(await page.getByText("Low Days is not medical advice.").count()).toBeLessThanOrEqual(2); // fever card + footer
  expect(await page.locator("section[aria-labelledby=sample] a.row").count()).toBe(3);
  await expect(page.locator("section[aria-labelledby=sample]")).toContainText("Low counts");
});

test("/about says the photo goes to an AI reader", async ({ page }) => {
  await page.goto("/about");
  await expect(page.locator("main")).toContainText("AI reader");
});

test("robots.txt and sitemap.xml exist and keep plans private", async ({ request }) => {
  const r = await request.get("/robots.txt");
  expect(r.status()).toBe(200);
  expect(await r.text()).toContain("Disallow: /plan");
  expect((await request.get("/sitemap.xml")).status()).toBe(200);
});
