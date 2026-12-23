import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import numbersJson from "../../public-data/research/numbers.json";

const numbers = numbersJson.numbers as unknown as Record<string, { display: string }>;
const d = (id: string) => numbers[id].display;
const PAGES = [
  { route: "/research", box: "What this does NOT show", ct: "Can’t tell", tables: 2 },
  { route: "/method", box: "What this does NOT show", ct: "Can’t tell", tables: 0 },
  { route: "/es/research", box: "Lo que esto NO muestra", ct: "No se puede saber", tables: 2 },
  { route: "/es/method", box: "Lo que esto NO muestra", ct: "No se puede saber", tables: 0 },
];

for (const p of PAGES) {
  test(`${p.route}: limits box, other days, held-out winter and coverage are on the page`, async ({ page }) => {
    await page.goto(p.route);
    const box = page.getByRole("region", { name: p.box });
    await expect(box).toBeVisible();
    await expect(box.locator("li")).toHaveCount(6);
    // The box comes before the first sensitivity or held-out number, so nobody reads those without it.
    const y = (await box.boundingBox())!.y;
    const held = page.locator("table", { has: page.locator('[data-n="held.2024-25.state.diff"]') });
    await expect(held).toHaveCount(1);
    expect(y).toBeLessThan((await held.boundingBox())!.y);
    for (const id of ["2024-25", "2023-24"].flatMap((w) => ["state", "county"].flatMap((l) => ["old", "old.ct", "new", "new.ct", "diff"].map((k) => `held.${w}.${l}.${k}`)))) {
      await expect(held.locator(`[data-n="${id}"]`), id).toHaveText(d(id));
    }
    await expect(page.locator('table:has([data-n="sens.cisplatin-pemetrexed.2025-26.state.sat"])')).toHaveCount(p.tables ? 1 : 0);
    // Coverage sits next to the headline and next to the state stand-in test.
    const covers = await page.locator("[data-covers]").evaluateAll((els) => els.map((e) => e.getAttribute("data-covers")));
    for (const c of ["headline", "ceiling", "standIn", "held", "lag"]) {
      if (c === "lag" && p.route === "/research") continue; // there it is the first sentence under the table
      expect(covers, c).toContain(c);
    }
    expect(await held.locator("th", { hasText: p.ct }).count()).toBe(2);
    // No table repeats a column name: a screen reader could not tell the two columns apart.
    const repeated = await page.locator("table").evaluateAll((ts) => ts.flatMap((t) => { const h = [...t.querySelectorAll("thead th")].map((x) => x.textContent); return h.filter((x, i) => h.indexOf(x) !== i); }));
    expect(repeated).toEqual([]);
  });

  test(`${p.route}: axe is clean, and no sideways scroll`, async ({ page }) => {
    await page.goto(p.route);
    await expect(page.locator("h1").first()).toBeVisible();
    // The Spanish shell sits inside the root <main>, so its header and footer are nested landmarks. That is a known,
    // written-down choice in app/es/layout.tsx (axe: moderate). Everything else must be clean at every level.
    const known = p.route.startsWith("/es") ? ["landmark-banner-is-top-level", "landmark-contentinfo-is-top-level"] : [];
    const res = await new AxeBuilder({ page }).disableRules(known).analyze();
    expect(res.violations.map((v) => `${v.impact} ${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });
}

test("every results table on /research says how much it could not tell or whom it covers", async ({ page }) => {
  await page.goto("/research");
  const near = await page.locator("main").evaluate((m) => [...m.querySelectorAll("table")].map((t) => {
    let text = (t as HTMLElement).innerText;
    let e = t.parentElement?.nextElementSibling;
    // Stop at the next heading or table, so a neighbour's note can't stand in for a missing one.
    for (; e && !/^H[23]$/.test(e.tagName) && !e.querySelector("table"); e = e.nextElementSibling) text += ` ${(e as HTMLElement).innerText}`;
    return { cap: (t.querySelector("caption") as HTMLElement).innerText, ok: /can’t tell|can’t-tell|covers|Median state|of people/i.test(text) };
  }));
  expect(near.length).toBeGreaterThanOrEqual(10);
  expect(near.filter((n) => !n.ok).map((n) => n.cap)).toEqual([]);
});
