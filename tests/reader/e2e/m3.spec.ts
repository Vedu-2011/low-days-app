import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// M3: the privacy words sit beside BOTH inputs (photo and text box), in English and Spanish, and say Claude may keep what it is sent.
let n = 0;
test.beforeEach(async ({ context }) => { n += 1; await context.setExtraHTTPHeaders({ "x-forwarded-for": `203.0.113.${(n % 250) + 1}` }); });

async function checks(page: Page) {
  const res = await new AxeBuilder({ page }).analyze();
  expect(res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

for (const lang of ["en", "es"] as const) {
  const base = lang === "es" ? "/es/start" : "/start";
  test(`${base}: the text box has its own privacy line and the card links Anthropic's retention page`, async ({ page }) => {
    await page.goto(base);
    const line = page.getByTestId("text-privacy");
    await expect(line).toBeVisible();
    await expect(line).toContainText("Claude");
    await expect(line).toContainText(lang === "es" ? "tiempo limitado" : "limited time");
    // The text box is described by that line (a screen reader reads it with the box).
    await expect(page.locator("#rd-text")).toHaveAttribute("aria-describedby", "rd-text-priv");
    const card = page.getByTestId("photo-privacy");
    await expect(card).toContainText(lang === "es" ? "30 días" : "30 days");
    const link = card.getByRole("link");
    await expect(link).toHaveAttribute("href", /^https:\/\/privacy\.claude\.com\//);
    await expect(link).toHaveAttribute("rel", /noreferrer/);
    await checks(page);
  });
}

test("/api/read-calendar: 21 KB of pasted text says 'too much text', not 'photo too big'", async ({ request }) => {
  const res = await request.post("/api/read-calendar", { data: { text: "chemo Dec 15 2026\n".repeat(1200) } });
  expect(res.status()).toBe(413);
  const j = await res.json();
  expect(j.message).toMatch(/too much text/i);
  expect(j.message).not.toMatch(/photo/i);
});
