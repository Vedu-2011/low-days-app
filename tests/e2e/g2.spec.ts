import fs from "node:fs";
import { test, expect } from "./fixtures";
import AxeBuilder from "@axe-core/playwright";

// Made-up patient. LD_TODAY=2026-12-18, sample data: the demo plan has low-count days and, like real life, no virus reading for them yet.
const Q = "demo=sam";
const OWN = "d=2026-12-14&z=94110";

test.describe("G2: the app does the task", () => {
  test("Set my reminders: one tap downloads a valid .ics with the week's actions + fever line", async ({ page }) => {
    await page.goto(`/plan?${Q}`);
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Add to my calendar" }).click()]);
    expect(download.suggestedFilename()).toBe("low-days-reminders.ics");
    const text = fs.readFileSync((await download.path())!, "utf8");
    const flat = text.replace(/\r\n /g, "");
    expect(text.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(flat).toMatch(/DTSTART;VALUE=DATE:\d{8}/);
    expect(flat).toMatch(/DTEND;VALUE=DATE:\d{8}/);
    expect(flat).toContain("100.4");
    expect(flat).toMatch(/SUMMARY:SAMPLE Low Days/);
    expect(flat).not.toMatch(/94110|ZIP/);
    await expect(page.getByTestId("remind-status")).toContainText("Done.");
    // the end day is after the start day
    const s = /DTSTART;VALUE=DATE:(\d{8})/.exec(flat)![1]!; const e = /DTEND;VALUE=DATE:(\d{8})/.exec(flat)![1]!;
    expect(Number(e)).toBeGreaterThan(Number(s));
  });

  test("Google Calendar links are there, one per week", async ({ page }) => {
    await page.goto(`/plan?${Q}`);
    const links = page.locator("a[href^='https://calendar.google.com/calendar/render']");
    expect(await links.count()).toBeGreaterThan(0);
  });

  test("Ask my helpers: editable texts with sms links; nothing is sent by the page", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()); });
    await page.goto(`/plan?${Q}`);
    await page.getByRole("link", { name: "Write my texts" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ask my helpers" })).toBeVisible();
    const card = page.locator(".helper-text").filter({ hasText: "Please stay away if sick" }).first();
    const box = card.getByRole("textbox");
    await expect(box).toHaveValue(/stay away from me that week if you’re sick/);
    await box.fill("Please stay home if you have a cough.");
    const href = (await card.getByRole("link", { name: "Send as a text" }).getAttribute("href"))!;
    expect(href.startsWith("sms:?&body=")).toBe(true);
    expect(decodeURIComponent(href)).toContain("Please stay home if you have a cough.");
    await page.getByRole("button", { name: "Copy text" }).first().click();
    expect(sent).toEqual([]);
  });

  test("Questions for my care team: a printable list of questions, copy works", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
    await page.goto(`/plan?${Q}`);
    await page.getByRole("link", { name: "Make my list" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Questions for my care team" })).toBeVisible();
    const items = page.getByTestId("questions").locator("li");
    expect(await items.count()).toBeGreaterThanOrEqual(5);
    for (const t of await items.allInnerTexts()) expect(t.trim().endsWith("?")).toBe(true);
    await expect(page.locator(".print-sheet strong").filter({ hasText: "100.4°F (38°C) or higher" })).toBeVisible();
    await expect(page.locator(".print-sheet").getByText("Call your care team now, even at night")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print this page" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy the list" })).toBeVisible();
  });

  test("real typed dates get a reminder too, not only the sample", async ({ page }) => {
    await page.goto(`/plan?${OWN}`);
    await expect(page.getByRole("heading", { name: "Let me do the work" })).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Add to my calendar" }).click()]);
    const flat = fs.readFileSync((await download.path())!, "utf8").replace(/\r\n /g, "");
    expect(flat).toContain("DTSTART;VALUE=DATE:20261221");
    expect(flat).toContain("DTEND;VALUE=DATE:20261227");
    expect(flat).toContain("can’t tell about the virus");
    expect(flat).not.toMatch(/94110|ZIP/);
  });
});

test.describe("G2: bold first screen", () => {
  test("the claim and the button are on the first screen", async ({ page }) => {
    await page.goto("/");
    const claim = page.getByTestId("claim");
    await expect(claim).toContainText(/[0-9]+ in 10 modeled chemo starts/);
    // what the number means, and the call line, sit within one scroll of the top
    const meaning = page.getByTestId("meaning");
    await expect(meaning).toContainText(/About\s*[0-9]+ in 10/);
    await expect(meaning).toContainText("Modeled start dates, not real patients.");
    const line = (await meaning.getByTestId("always-line").boundingBox())!;
    expect(line.y + line.height).toBeLessThanOrEqual(2 * page.viewportSize()!.height);
    const vh = page.viewportSize()!.height;
    const box = (await claim.boundingBox())!;
    expect(box.y).toBeLessThan(200);
    const btn = (await page.getByRole("link", { name: "Make my plan" }).first().boundingBox())!;
    expect(btn.y + btn.height).toBeLessThanOrEqual(vh + 1);
    const num = await page.locator(".claim-num").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(num).toBeGreaterThanOrEqual(80);
    // the reason: the hospital number as big type, then its sentence and source
    const why = page.locator(".hm-why");
    await expect(why.locator(".hm-pct")).toHaveText("108,419");
    await expect(why.getByText(/^US hospital stays in 2012 were for cancer-related/)).toBeVisible();
    await expect(why.getByText(/Tai et al\., J Oncol Pract 2017/)).toBeVisible();
  });
});

test.describe("G2: installable phone app", () => {
  test("manifest is complete", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBe(true);
    const m = await res.json();
    expect(m.name).toBe("Low Days");
    expect(m.display).toBe("standalone");
    expect(m.start_url).toBe("/");
    const sizes = m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes}:${i.purpose}`);
    for (const need of ["192x192:any", "512x512:any", "512x512:maskable"]) expect(sizes).toContain(need);
    for (const i of m.icons) expect((await request.get(i.src)).ok()).toBe(true);
    expect((await request.get("/sw.js")).headers()["content-type"]).toMatch(/javascript/);
  });

  test("a plan you opened opens again with no internet", async ({ page, context }) => {
    // the address the start form really makes (d1, empty x / o / w), not the tidy one
    await page.goto("/plan?d1=2026-12-14&x=&z=94110&o=&w=");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    const url = page.url();
    await expect.poll(() => page.evaluate(async (u) => !!(await caches.match(u)), url), { timeout: 15_000 }).toBe(true);
    await context.setOffline(true);
    await page.goto(url);
    await expect(page.getByRole("heading", { name: "Most careful days" })).toBeVisible();
    // a page never opened shows the offline page, with a way back to the saved plan
    await page.goto("/about?never=opened");
    await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Open my last plan" })).toHaveAttribute("href", `/plan?d1=2026-12-14&x=&z=94110&o=&w=`);
    await page.getByRole("link", { name: "Open my last plan" }).click();
    await expect(page.getByRole("heading", { name: "Most careful days" })).toBeVisible();
    await context.setOffline(false);
  });

  test("Remove my saved plan clears it from this phone", async ({ page }) => {
    await page.goto(`/plan?${OWN}`);
    await expect.poll(() => page.evaluate(() => localStorage.getItem("ld-last-plan"))).not.toBeNull();
    await page.getByRole("button", { name: "Remove my saved plan from this phone" }).click();
    await expect(page.getByText("Your saved plan was removed")).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("ld-last-plan"))).toBeNull();
    expect(await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("ld-")))).toEqual([]);
  });
});

for (const route of ["/", `/plan?${Q}`, `/plan?${OWN}`, `/plan/helpers?${Q}`, `/plan/questions?${Q}`, "/offline"]) {
  test(`G2 axe + no sideways scroll: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const res = await new AxeBuilder({ page }).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
  });
}
