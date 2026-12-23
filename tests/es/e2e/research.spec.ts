import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

type Entry = { display: string };
const numbers = (JSON.parse(fs.readFileSync(path.join(process.cwd(), "public-data/research/numbers.json"), "utf8")) as { numbers: Record<string, Entry> }).numbers;
const spanish = (d: string) => d.replace(/ billion$/, " mil millones");

for (const route of ["/es/research", "/es/data", "/es/method"]) {
  test(`every number on ${route} equals numbers.json`, async ({ page }) => {
    await page.goto(route);
    const found = await page.locator("[data-n]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-n"), e.textContent]));
    if (route !== "/es/method") expect(found.length).toBeGreaterThan(route === "/es/data" ? 3 : 40);
    else expect(found.length).toBeGreaterThan(30);
    for (const [id, text] of found) {
      expect(numbers[id as string], `numbers.json has ${id}`).toBeTruthy();
      expect(text, id as string).toBe(spanish(numbers[id as string].display));
    }
  });

  test(`${route} is Spanish, links to the English full text, and has no second h1`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator(".es-root")).toHaveAttribute("lang", "es");
    const en = page.locator(".es-main a[lang='en']").first();
    await expect(en).toHaveAttribute("href", /^\/(research|data|method)/);
    const whole = await page.locator(".es-main").evaluate((el) => {
      const c = el.cloneNode(true) as HTMLElement;
      c.querySelectorAll("[lang='en'], style, script, a").forEach((n) => n.remove());
      return c.innerText;
    });
    // /es/method also lists ct1's rules, whose "app choice" notes are English. Check only the replay section I added.
    const text = route === "/es/method" ? whole.slice(whole.indexOf("5. Prueba")) : whole;
    expect(text.length).toBeGreaterThan(200);
    const leak = /.{0,40}\b(the|and|with|which|that is|are not|is not)\b.{0,40}/.exec(text);
    expect(leak?.[0] ?? null).toBeNull();
    // The page may say it was written with AI help and not yet read by a native speaker. It must never say it was reviewed.
    expect(text).not.toMatch(/revisad[oa] por (un|una)/i);
  });
}

test("research summary keeps its honest limits and no forecast", async ({ page }) => {
  await page.goto("/es/research");
  await expect(page.locator("#limites")).toBeVisible();
  await expect(page.locator("#limites ~ p").first()).toBeVisible();
  await expect(page.locator(".es-main")).toContainText("No hace pronósticos");
  await expect(page.locator("body")).toContainText("No es consejo médico");
  await expect(page.locator("body")).toContainText("todavía no la ha revisado");
});

test("data page links the same files the English page does", async ({ page }) => {
  await page.goto("/es/data");
  const hrefs = await page.locator("tbody a").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  const files = (JSON.parse(fs.readFileSync(path.join(process.cwd(), "public-data/research/numbers.json"), "utf8")) as { files: { name: string }[] }).files;
  expect(hrefs.sort()).toEqual(files.map((f) => `/data/files/${f.name}`).sort());
  for (const h of hrefs.slice(0, 3)) { const r = await page.request.get(h as string); expect(r.ok()).toBeTruthy(); }
});

test("footer on a Spanish page points to the Spanish research and data pages", async ({ page }) => {
  await page.goto("/es/about");
  const foot = page.locator(".es-root footer.foot");
  await expect(foot.locator("a[href='/es/research']")).toHaveCount(1);
  await expect(foot.locator("a[href='/es/data']")).toHaveCount(1);
});
