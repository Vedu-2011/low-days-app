import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Live-data server (LD_DATA=live, LD_TODAY=2026-12-18). Made-up patients only.
const Q = "d=2026-12-08&z=94110";
const ROUTES = [
  "/", "/start", `/plan?${Q}`, "/plan?demo=sam", `/day/2026-12-16?${Q}`, `/plan/print?${Q}`, `/share?${Q}`,
  "/about", "/method", "/es/method", "/research", "/es", "/es/start", `/es/plan?${Q}`,
];

const MIN = 44;

/** Interactive things a thumb must hit. Links that sit inside a sentence are exempt (WCAG 2.5.8 inline exception). */
async function smallTargets(page: Page) {
  return page.evaluate((min) => {
    const bad: string[] = [];
    const sel = "a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab]";
    document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return;
      if (el.closest(".skip")) return;
      // a native checkbox/radio inside a <label> is hit through the label
      const lab = el.closest("label");
      const box = lab && (el as HTMLInputElement).type && /checkbox|radio/.test((el as HTMLInputElement).type) ? lab.getBoundingClientRect() : r;
      if (Math.round(box.width) >= min && Math.round(box.height) >= min) return;
      if (el.tagName === "A" && cs.display === "inline" && el.parentElement && /^(P|LI|SPAN|SMALL|TD|DD)$/.test(el.parentElement.tagName) && (el.parentElement.textContent ?? "").trim().length > (el.textContent ?? "").trim().length + 8) return;
      bad.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 40) || el.getAttribute("aria-label") || (el as HTMLInputElement).name}" ${Math.round(box.width)}x${Math.round(box.height)}`);
    });
    return bad;
  }, MIN);
}

for (const route of ROUTES) {
  test(`phone: ${route} no sideways scroll, tap targets >= ${MIN}px`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, "sideways scroll px").toBeLessThanOrEqual(0);
    expect(await smallTargets(page), "tap targets under 44px").toEqual([]);
  });

  test(`phone: ${route} layout does not jump while loading`, async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(route, { waitUntil: "load" });
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } window.scrollTo(0, 0); });
    await page.waitForTimeout(800);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls, "cumulative layout shift").toBeLessThan(0.05);
  });

  test(`phone: ${route} dark mode stays readable`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    // The app is a light, warm-paper design. In a dark phone it must stay fully light (no half-dark form boxes).
    const look = await page.evaluate(() => {
      const lum = (c: string) => { const m = c.match(/\d+(\.\d+)?/g)!.map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255; };
      const bg = lum(getComputedStyle(document.body).backgroundColor);
      const fg = lum(getComputedStyle(document.body).color);
      const controls = [...document.querySelectorAll<HTMLElement>("input:not([type=hidden]), select, textarea")].map((e) => getComputedStyle(e).colorScheme);
      return { bg, fg, controls, scheme: getComputedStyle(document.documentElement).colorScheme };
    });
    expect(look.bg).toBeGreaterThan(0.85);
    expect(look.fg).toBeLessThan(0.3);
    expect(look.scheme).toBe("light");
    for (const c of look.controls) expect(c).toBe("light");
    const res = await new AxeBuilder({ page }).analyze();
    expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  });
}
