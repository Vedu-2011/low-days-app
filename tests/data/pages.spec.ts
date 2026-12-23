import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";
import { isForecastFree, strayNumbers } from "./helpers";
import { privateNamesIn } from "./privateNames";
import numbersJson from "../../public-data/research/numbers.json";

const DIR = path.resolve(__dirname, "../../public-data/research");
const numbers = numbersJson.numbers as unknown as Record<string, { display: string }>;
const PAGES = ["/research", "/data", "/method"];

for (const route of PAGES) {
  test(`every number on ${route} equals numbers.json`, async ({ page }) => {
    await page.goto(route);
    const found = await page.$$eval("[data-n]", (els) => els.map((e) => [e.getAttribute("data-n") ?? "", e.textContent ?? ""]));
    expect(found.length).toBeGreaterThanOrEqual(route === "/data" ? 3 : 10);
    for (const [id, text] of found) {
      expect(numbers[id], `unknown number id ${id}`).toBeDefined();
      expect(text, id).toBe(numbers[id].display);
    }
  });

  test(`no forecast wording outside a negation on ${route}`, async ({ page }) => {
    await page.goto(route);
    const text = await page.locator("main").innerText();
    expect(isForecastFree(text)).toEqual([]);
  });

  test(`axe is clean on ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const res = await new AxeBuilder({ page }).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });

  test(`no sideways scroll on ${route}`, async ({ page }) => {
    await page.goto(route);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
  });
}

test("/research prose has no loose numbers", async ({ page }) => {
  await page.goto("/research");
  // Take out every <N> span and every cell that is printed straight from a file, then read what is left.
  const text = await page.locator("main").evaluate((m) => {
    m.querySelectorAll("[data-n], [data-from-file]").forEach((e) => e.replaceWith(" "));
    return (m as HTMLElement).innerText;
  });
  expect(strayNumbers(text)).toEqual([]);
});

test("every figure on /research loads and has alt text", async ({ page }) => {
  await page.goto("/research");
  const imgs = await page.$$eval("main img", (els) => els.map((e) => ({ alt: e.getAttribute("alt") ?? "", src: e.getAttribute("src") ?? "" })));
  expect(imgs.length).toBe(5);
  for (const i of imgs) {
    expect(i.alt.length, i.src).toBeGreaterThan(40);
    const res = await page.request.get(i.src);
    expect(res.status(), i.src).toBe(200);
  }
});

test("every file in public-data/research downloads with the right size", async ({ request }) => {
  const names = fs.readdirSync(DIR);
  expect(names.length).toBeGreaterThanOrEqual(19);
  for (const n of names) {
    const res = await request.get(`/data/files/${n}`);
    expect(res.status(), n).toBe(200);
    const body = await res.body();
    expect(body.length, n).toBe(fs.statSync(path.join(DIR, n)).size);
  }
});

test("the files route says 404 in plain words for anything else", async ({ request }) => {
  for (const n of ["nope.csv", "..%2Fzip-county.json", "county_week.csv.bak"]) {
    const res = await request.get(`/data/files/${n}`);
    expect(res.status(), n).toBe(404);
    expect(await res.text()).toBe("We can’t find that file.");
  }
});

test("/data lists sizes and row counts that equal the disk", async ({ page }) => {
  await page.goto("/data");
  const rows = await page.$$eval("table tbody tr", (trs) =>
    trs.map((tr) => ({
      name: tr.querySelector("th a")?.textContent ?? "",
      bytes: tr.querySelector("[data-bytes]")?.getAttribute("data-bytes") ?? "",
      rows: tr.querySelector("[data-rows]")?.getAttribute("data-rows") ?? "",
    })).filter((r) => r.name),
  );
  expect(rows.length).toBeGreaterThanOrEqual(13);
  for (const r of rows) {
    expect(Number(r.bytes), r.name).toBe(fs.statSync(path.join(DIR, r.name)).size);
    if (r.rows) {
      const lines = fs.readFileSync(path.join(DIR, r.name), "utf8").split(/\r?\n/).filter((l) => l.trim()).length - 1;
      expect(Number(r.rows), r.name).toBe(lines);
    }
  }
});

test("only people with written permission are named on /research", async ({ page }) => {
  await page.goto("/research");
  const text = await page.locator("main").innerText();
  expect(text).toContain("Rochelle Holm");
  expect(text).not.toContain("EXPERT");
  expect(privateNamesIn(text)).toEqual([]);
  // Paraphrases must not look like direct quotes.
  const expertsSection = await page.locator("#experts ~ ul").first().innerText();
  expect(expertsSection).not.toMatch(/[“"][^”"]{40,}[”"]/);
});

/** Pin sentences to the numbers they say, so a swapped id (rural/urban, state/county) fails. */
test("key sentences on /research say the right number", async ({ page }) => {
  await page.goto("/research");
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  const d = (id: string) => numbers[id].display;
  const claims = [
    `${d("cov.nosite.any")} of people live in a county with no sewer site`,
    `Among rural people that is ${d("cov.nosite.rural")}`,
    `among urban people ${d("cov.nosite.urban")}`,
    `the same level ${d("fb.state.same")} of the time and missed ${d("fb.state.missed")}`,
    `in the average of ${d("head.county.n")} counties that have a sewer site`,
  ];
  for (const c of claims) expect(text, c).toContain(c);
});

test("replication table shows county counts, the state-resampled county interval and the can’t-tell shares", async ({ page }) => {
  await page.goto("/research");
  const text = (await page.locator("table", { hasText: "Start Saturdays" }).innerText()).replace(/\s+/g, " ");
  for (const w of ["2023-24", "2024-25", "2025-26"]) {
    const id = `rep.${w}.county`;
    expect(text, id).toContain(`${numbers[id].display} (${numbers[`${id}.n`].display})`);
    const sens = `sens.default.${w}`;
    expect(text, w).toContain(`${numbers[`${sens}.county.sat.lo`].display}–${numbers[`${sens}.county.sat.hi`].display}`);
    for (const l of ["state", "county"]) expect(text, w).toContain(numbers[`${sens}.${l}.sat.ct`].display);
  }
});

test("/method says rural and urban people, not counties, for the no-site share", async ({ page }) => {
  await page.goto("/method");
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  expect(text).toContain(`${numbers["cov.nosite.rural"].display} of rural people`);
  expect(text).toContain(`${numbers["cov.nosite.urban"].display} of urban people`);
});

test("/api/health reports asOf, mode and freshness counts that add up", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  const h = await res.json();
  expect(h.mode).toBe("sample");
  expect(h.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(h.freshness.fresh + h.freshness.a_little_old + h.freshness.cant_tell).toBe(h.seriesTotal);
  expect(h.countiesWithSite).toBeGreaterThan(800);
});

// ---- R3: one virus at a time, three winters, the longer hospital check, who the map misses ----

test("/research has the R3 sections and a chart in each", async ({ page }) => {
  await page.goto("/research");
  for (const id of ["viruses", "replication", "hospital", "coverage"]) {
    await expect(page.locator(`h2#${id}`)).toHaveCount(1);
    await expect(page.locator(`a[href="#${id}"]`).first()).toBeVisible();
  }
  // Charts A–D, plus the longer hospital table's chart: four distinct charts at least.
  const charts = await page.locator("figure ul[aria-label]").count();
  expect(charts).toBeGreaterThanOrEqual(5);
  const caps = await page.locator("figure:has(ul[aria-label]) figcaption").allInnerTexts();
  for (const c of ["Chart A", "Chart B", "Chart C", "Chart D"]) expect(caps.some((t) => t.startsWith(c)), c).toBe(true);
});

test("/research per-virus table shows every virus, with no interval for flu A", async ({ page }) => {
  await page.goto("/research#viruses");
  const tbl = page.locator("table", { has: page.locator("th", { hasText: "Any of the three" }) }).first();
  const flu = await tbl.locator("tr", { has: page.locator("th:text-is('Flu A')") }).innerText();
  expect(flu).toContain(numbers["head.virus.FluA"].display);
  expect(flu).toContain("did not compute an interval");
  const covid = await tbl.locator("tr", { has: page.locator("th:text-is('COVID')") }).innerText();
  expect(covid.replace(/\s+/g, " ")).toContain(
    `${numbers["h3.state.COVID"].display} (${numbers["h3.state.COVID.lo"].display}–${numbers["h3.state.COVID.hi"].display})`,
  );
});

test("/research is honest about RSV, the hospital data and the state stand-in", async ({ page }) => {
  await page.goto("/research");
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  expect(text).toContain("RSV is odd, and I say so");
  expect(text).toContain(`${numbers["rsv.floor.n"].display} of ${numbers["rsv.floor.all"].display}`);
  expect(text).toContain("probably too low");
  expect(text).toContain("never compare the raw wastewater value");
  expect(text).toContain("a census, and not new admissions");
  expect(text).toContain("did not run a season-free test");
  expect(text).toContain("about areas and weeks, not people");
  expect(text).toContain("a little too confident");
  expect(text).toContain("must never be shown as “your area is low”");
  expect(text).toContain("I would not quote the headline as a rate for next winter");
  expect(text).toContain(`between ${numbers["rep.range.lo"].display} and ${numbers["rep.range.hi"].display}`);
});

for (const route of ["/research", "/method"]) {
  test(`every bar on ${route} is drawn as long as its number`, async ({ page }) => {
    await page.goto(route);
    const bars = await page.$$eval("figure ul[aria-label] li", (lis) => {
      const valueOf = (li: Element) => li.children[1]?.querySelector("[data-n]");
      return lis.map((li) => ({
        // A row label can hold numbers too ("days 7–12"), so read the number that sits after the bar's label.
        value: valueOf(li)?.textContent ?? "",
        id: valueOf(li)?.getAttribute("data-n") ?? "",
        width: (li.querySelector("span[aria-hidden] > span") as HTMLElement | null)?.style.width ?? "",
        max: li.closest("figure")?.querySelector("ul")?.getAttribute("aria-label")?.includes("Correlation") ? 1 : 100,
      }));
    });
    expect(bars.length).toBeGreaterThan(route === "/method" ? 10 : 20);
    for (const b of bars) {
      const v = parseFloat(b.value.replace(/[^\d.]/g, ""));
      expect(parseFloat(b.width), `${b.id}`).toBeCloseTo((v / b.max) * 100, 0);
    }
  });
}

test("/method has one chart each for virus, winters, hospital and coverage", async ({ page }) => {
  await page.goto("/method");
  const labels = await page.$$eval("figure ul[aria-label]", (els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  for (const part of ["by virus", "by winter", "patients in hospital", "no wastewater site"]) {
    expect(labels.filter((l) => l.includes(part)).length, part).toBe(1);
  }
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  expect(text).toContain("My RSV figure is probably too low");
  expect(text).toContain("It counts patients in beds, not new admissions");
  expect(text).toContain("I can’t tell from it which one comes first");
});

test("/method prints no planner notes and no expert names next to rules (R3 F2)", async ({ page }) => {
  await page.goto("/method");
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  for (const bad of ["Planner", "EXPERT", "permission to quote", "Build must match", "ct2", "ct1", "App choice:"]) {
    expect(text, bad).not.toContain(bad);
  }
  expect(privateNamesIn(text)).toEqual([]);
  expect(text).toContain("A choice made for this app");
});

test("/data says WastewaterSCAN research users are required to contact them, and has a start-here box (R3 F5, judges 14)", async ({ page }) => {
  await page.goto("/data");
  const text = (await page.locator("main").innerText()).replace(/\s+/g, " ");
  expect(text).toContain("is required to contact them");
  expect(text).not.toContain("asks research users");
  await expect(page.getByRole("heading", { name: "Start here" })).toBeVisible();
});

test("/data download links are at least 44px tall (R3 perf a11y)", async ({ page }) => {
  await page.goto("/data");
  const small = await page.$$eval("main table a[download], main ul a[href^='/data/files/']", (els) =>
    els.filter((e) => !e.closest("section[class*='start']")) // inline links in the "Start here" sentences are exempt (WCAG 2.5.8)
      .map((e) => ({ t: e.textContent, h: e.getBoundingClientRect().height })).filter((x) => x.h < 43.5));
  expect(small).toEqual([]);
});

test("/research contents list stays on the page and uses the width at 1440 (R3 judges 5)", async ({ page }, info) => {
  await page.goto("/research");
  const toc = page.getByRole("list", { name: "Contents of this page" });
  await expect(toc).toBeVisible();
  const box = await toc.boundingBox();
  const h1 = await page.locator("h1").boundingBox();
  if (info.project.name.includes("1440")) expect(box!.x).toBeGreaterThan(h1!.x + 600);
  else expect(box!.x).toBeLessThan(60);
  const shortHeadline = await page.locator("main").innerText();
  expect(shortHeadline).not.toMatch(/\d%–\d+%\s+is how far/);
});
