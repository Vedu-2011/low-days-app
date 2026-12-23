import { type Browser, type Page, type Request } from "@playwright/test";
import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// A made-up number in the reserved 555-01xx range. It must never leave the device.
const PHONE = "555-010-0199";
const PHONE_DIGITS = PHONE.replace(/\D/g, "");
const Q = "d=2026-12-14&z=94110&o=no";
async function serious(page: Page) {
  const res = await new AxeBuilder({ page }).analyze();
  return res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`);
}

/** All the places a number could hide in a request. */
function requestText(r: Request): string {
  return [r.url(), r.postData() ?? "", JSON.stringify(r.headers())].join("\n").replace(/[^\d]/g, "");
}

/** Makes a link on /share (or /es/share) and returns the whole address, with the part after "#". */
async function makeLink(page: Page, path = "/share", button = "Make a link") {
  await page.goto(`${path}?${Q}`);
  await page.getByRole("button", { name: button }).click();
  const link = page.getByTestId("share-url");
  await expect(link).toBeVisible();
  const href = (await link.getAttribute("href")) ?? "";
  expect(href, "share link").toMatch(/\/p#1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  return href;
}

/** Opens a link the way a helper would: a brand-new browser (no cookies, no storage, nothing from the first one). */
async function openAsHelper(browser: Browser, href: string, size: { width: number; height: number } | null, opts: { fixedTime?: number } = {}) {
  const context = await browser.newContext({ viewport: size ?? { width: 375, height: 800 } });
  const page = await context.newPage();
  const seen: Request[] = [];
  page.on("request", (r) => seen.push(r));
  if (opts.fixedTime) await page.clock.setFixedTime(opts.fixedTime);
  const res = await page.goto(href);
  return { context, page, res, seen };
}

test("the care-team phone number never leaves the device (network log)", async ({ page }) => {
  const seen: Request[] = [];
  page.on("request", (r) => seen.push(r));
  await page.goto(`/plan?${Q}`);
  await page.getByRole("button", { name: "Add my care team’s number" }).click();
  await page.getByLabel("Care team phone number").fill(PHONE);
  await page.getByRole("button", { name: "Save number" }).click();
  await expect(page.getByRole("link", { name: /Call my care team, 555-010-0199/ })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("ld-care-phone"))).toBe(PHONE);
  // Walk every page and make a share while the number is saved.
  await page.goto(`/share?${Q}`);
  await page.getByRole("button", { name: "Make a link" }).click();
  await expect(page.getByTestId("share-url")).toBeVisible();
  await page.goto(`/plan/print?${Q}`);
  await expect(page.getByTestId("print-phone")).toContainText(PHONE);
  await page.goto(`/day/2026-12-21?${Q}`);
  await page.goto("/start");
  expect(seen.length).toBeGreaterThan(5);
  const leaks = seen.filter((r) => requestText(r).includes(PHONE_DIGITS)).map((r) => `${r.method()} ${r.url()}`);
  expect(leaks).toEqual([]);
  // The plan address (page requests) carries the dates and ZIP, never the phone.
  // Making a link sends nothing to the server at all.
  expect(seen.some((r) => r.url().includes("/api/share"))).toBe(false);
});

test("share link: plan locked after #, nothing private in the page or address, opens in a NEW browser", async ({ page, browser }) => {
  const href = await makeLink(page);
  const u = new URL(href);
  expect(u.pathname).toBe("/p");
  expect(u.search).toBe("");
  for (const bad of [/94110/, /\d{4}-\d{2}-\d{2}/, /San.?Francisco/i, /06075/, /\bd=|\bz=/]) expect(href, String(bad)).not.toMatch(bad);
  const { context, page: helper, res, seen } = await openAsHelper(browser, href, page.viewportSize());
  expect(res?.status()).toBe(200);
  expect(res?.headers()["referrer-policy"]).toBe("no-referrer");
  expect(res?.headers()["x-content-type-options"]).toBe("nosniff");
  expect(res?.headers()["x-robots-tag"]).toContain("noindex");
  expect(res?.headers()["x-frame-options"]).toBe("DENY");
  await expect(helper.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(helper.getByRole("heading", { level: 1 })).toHaveText("You’re helping someone through chemo");
  const text = await helper.locator("main").innerText();
  for (const bad of [/94110/, /San Francisco/, /\b20\d\d-\d\d-\d\d\b/, /\bDec(ember)?\s+\d+(?!,? 20)/, /Day \d/]) expect(text, String(bad)).not.toMatch(bad);
  expect(text).toMatch(/Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday/);
  expect(text).toContain("Low-count day");
  expect(text).toContain("A day with no mark is not a promise that nothing can happen");
  expect(text).toMatch(/This link works until [A-Z][a-z]+ \d{1,2}, 20\d\d\./);
  // The part after # is never in a request address, a body or a header (the browser keeps it).
  const key = href.split("#")[1]!.split(".")[2]!;
  const leaks = seen.filter((r) => [r.url().split("#")[0], r.postData() ?? "", JSON.stringify(r.headers())].join("\n").includes(key));
  expect(leaks.map((r) => r.url())).toEqual([]);
  expect(seen.some((r) => r.url().includes("/api/"))).toBe(false);
  await context.close();
});

test("the helper page has the clinic line and no care-team call button", async ({ page, browser }) => {
  const href = await makeLink(page);
  const { context, page: helper } = await openAsHelper(browser, href, page.viewportSize());
  await expect(helper.getByTestId("clinic-line")).toHaveText(/^Flu is high in the patient’s area at the last CDC report\. Remind patients on chemo: mask in public, skip crowds, call at 100\.4°F \(38°C\)\.$/);
  await expect(helper.getByRole("button", { name: /care team’s number/ })).toHaveCount(0);
  expect(await serious(helper)).toEqual([]);
  await context.close();
});

test("no way to 'stop sharing': the page says how long it lasts and how to stop sooner", async ({ page }) => {
  await makeLink(page);
  await expect(page.getByRole("button", { name: /Stop sharing/ })).toHaveCount(0);
  await expect(page.getByTestId("share-expiry")).toHaveText(/^Anyone with this link can see it until it expires on [A-Z][a-z]+ \d{1,2}, 20\d\d\. To stop sooner, make a new plan and don’t send the old link\.$/);
});

test("a link past its 30 days, a changed link and a made-up link all give the same friendly page", async ({ page, browser }) => {
  const href = await makeLink(page);
  const [base, frag] = href.split("#");
  const [v, locked, key] = frag!.split(".");
  const flipped = `${locked!.slice(0, 10)}${locked![10] === "A" ? "B" : "A"}${locked!.slice(11)}`;
  const cases: [string, number | undefined][] = [
    [href, Date.now() + 31 * 24 * 3600 * 1000],
    [`${base}#${v}.${flipped}.${key}`, undefined],
    [`${base}#${v}.${locked}`, undefined],
    [`${base}#nonsense`, undefined],
    [base!, undefined],
  ];
  for (const [url, fixedTime] of cases) {
    const { context, page: helper } = await openAsHelper(browser, url, page.viewportSize(), { fixedTime });
    await expect(helper.getByRole("heading", { name: "We can’t find that plan." }), url.slice(-30)).toBeVisible();
    await expect(helper.getByRole("link", { name: "Go to the home page" })).toBeVisible();
    await expect(helper.locator("body")).not.toContainText(/stack|TypeError|at \w+ \(/);
    await context.close();
  }
});

test("old-style /p/<code> links and the old share API give a friendly 404 / 410", async ({ page, request }) => {
  const res = await page.goto("/p/abcdefghijklmnopqrstuvwxyz");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "We can’t find that plan." })).toBeVisible();
  for (const call of [() => request.post("/api/share", { data: { query: Q } }), () => request.delete("/api/share/abcdefghijklmnopqrstuvwxyz"), () => request.get("/api/share")]) {
    const r = await call();
    expect(r.status()).toBe(410);
    expect(r.headers()["content-type"]).toContain("application/json");
    expect((await r.json()).error).toMatch(/phone|server/);
  }
});

test("/share: privacy text comes before the link, QR + text link + copy status, axe clean", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/share?${Q}`);
  const privacyY = (await page.getByRole("heading", { name: "What this link shows, and what I keep" }).boundingBox())?.y ?? Infinity;
  const buttonY = (await page.getByRole("button", { name: "Make a link" }).boundingBox())?.y ?? -1;
  expect(privacyY).toBeLessThan(buttonY);
  await expect(page.locator("main")).toContainText("Your dates and ZIP are in this page’s address.");
  await page.getByRole("button", { name: "Make a link" }).click();
  const qr = page.getByRole("img", { name: "QR code for the same link" });
  await expect(qr).toBeVisible();
  const link = page.getByTestId("share-url");
  const href = await link.getAttribute("href");
  await expect(link).toContainText(href!);
  await expect(page.getByRole("link", { name: "Send by text message" })).toHaveAttribute("href", /^sms:\?&body=Here%20is%20my%20Low%20Days%20plan%3A%20/);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("status")).toContainText("Link copied.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(href);
  expect(await serious(page)).toEqual([]);
});

test("/share shows a friendly message when the browser cannot lock the link", async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window.crypto, "subtle", { value: undefined, configurable: true }); });
  await page.goto(`/share?${Q}`);
  await page.getByRole("button", { name: "Make a link" }).click();
  await expect(page.getByRole("status")).toContainText("Something went wrong. Please try again.");
  await expect(page.getByRole("link", { name: "Print my plan" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(/stack|TypeError|at \w+ \(/);
});

test("clinic line on /plan: one line, Copy works, no name or chemo date", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/plan?${Q}`);
  const line = await page.getByTestId("clinic-line").innerText();
  expect(line).toMatch(/^Flu is high in San Francisco County, CA at the last CDC report \(week of [A-Z][a-z]{2} \d{1,2}\)\. Remind patients on chemo: mask in public, skip crowds, call at 100\.4°F \(38°C\)\.$/);
  expect(line).not.toMatch(/\d{4}-\d{2}|delay/i);
  await page.getByRole("button", { name: "Copy line" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Line copied." })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(line);
  expect(await serious(page)).toEqual([]);
});

test("print sheet: legend at least 12 pt, the not-a-promise line, phone when saved, rows not clipped", async ({ page }) => {
  await page.goto(`/plan?${Q}`);
  await page.evaluate((p) => window.localStorage.setItem("ld-care-phone", p), PHONE);
  await page.goto(`/plan/print?${Q}`);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByTestId("print-phone")).toContainText(PHONE);
  await expect(page.locator(".print-sheet")).toContainText("A day with no mark is not a promise that nothing can happen.");
  const sizes = await page.$$eval(".legend p, .legend h2", (els) => els.map((e) => parseFloat(getComputedStyle(e).fontSize)));
  const PT12_IN_PX = 16;
  expect(sizes.length).toBeGreaterThan(3);
  for (const s of sizes) expect(s).toBeGreaterThanOrEqual(PT12_IN_PX);
  await expect(page.locator("header.top")).toBeHidden();
  await expect(page.getByRole("button", { name: "Print this page" })).toBeHidden();
  const clipped = await page.$$eval(".print-sheet tbody tr", (rows) => rows.filter((r) => r.scrollWidth > r.clientWidth + 1).length);
  expect(clipped).toBe(0);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(1);
  await page.emulateMedia({ media: "screen" });
  expect(await serious(page)).toEqual([]);
});

test("print sheet with no saved number leaves a blank line to write on", async ({ page }) => {
  await page.goto(`/plan/print?${Q}`);
  await expect(page.getByRole("heading", { name: "My care team’s phone number" })).toBeVisible();
  await expect(page.getByTestId("print-phone")).not.toContainText(/\d/);
});

test("Spanish helper page: weekday names in Spanish, no ZIP or dates, friendly page for a bad link, axe clean", async ({ page, browser }) => {
  const href = await makeLink(page, "/es/share", "Crear un enlace");
  expect(href).toMatch(/\/es\/p#1\./);
  const { context, page: helper, res } = await openAsHelper(browser, href, page.viewportSize());
  expect(res?.status()).toBe(200);
  await expect(helper.getByRole("heading", { level: 1 })).toContainText("ayudando");
  const text = await helper.locator("main").innerText();
  expect(text).toMatch(/lunes|martes|miércoles|jueves|viernes|sábado|domingo/);
  expect(text).not.toMatch(/94110|\b20\d\d-\d\d-\d\d\b|Día \d/);
  expect(text).toMatch(/Este enlace funciona hasta el /);
  expect(await serious(helper)).toEqual([]);
  await helper.goto("/es/p#nonsense");
  await expect(helper.getByRole("heading", { level: 1 })).toContainText("No encontramos ese plan");
  await context.close();
});
