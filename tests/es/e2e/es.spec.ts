import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { reassuringEs } from "../_reassure";

const Q = "demo=sam";
const ROUTES = ["/es", "/es/start", `/es/plan?${Q}`, `/es/plan/print?${Q}`, `/es/day/2026-12-21?${Q}`, `/es/share?${Q}`, "/es/method", "/es/research", "/es/data", "/es/about", "/es/start?error=Please%20add%20at%20least%20one%20chemo%20date."];
// Words that would mean English leaked into a Spanish page body (the English links in the header/footer are marked lang="en").
const ENGLISH = /\b(Make my plan|Your next 3 weeks|Call my care team|care team now|Most careful days|Source:|What you can do|Please check|Home|About)\b/;

for (const route of ROUTES) {
  test(`axe + Spanish only: ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator(".es-root")).toHaveAttribute("lang", "es");
    const res = await new AxeBuilder({ page }).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
    // The English header/footer are hidden; only the Spanish chrome is visible.
    await expect(page.locator("body > header.top")).toBeHidden();
    await expect(page.locator("body > footer.foot")).toBeHidden();
    const text = await page.locator(".es-root").evaluate((el) => {
      const c = el.cloneNode(true) as HTMLElement;
      c.querySelectorAll("[lang='en'], style, script").forEach((n) => n.remove());
      return c.innerText;
    });
    expect(text).not.toMatch(ENGLISH);
  });

  test(`no sideways scroll: ${route}`, async ({ page }) => {
    await page.goto(route);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
  });
}

test("fever card on the plan says 100.4°F and 38°C and call now", async ({ page }) => {
  await page.goto(`/es/plan?${Q}`);
  const fever = page.locator("#fever");
  await expect(fever).toContainText("100.4°F");
  await expect(fever).toContainText("38°C");
  await expect(fever).toContainText("Llame ya a su equipo de atención");
  await expect(page.getByText("100.4°F (38°C) o más? Llame ya")).toBeVisible();
});

test("fever card on the day page and the helper/print pages too", async ({ page }) => {
  for (const r of [`/es/day/2026-12-21?${Q}`, "/es"]) {
    await page.goto(r);
    await expect(page.locator("#fever")).toContainText("38°C");
  }
  await page.goto(`/es/plan/print?${Q}`);
  await expect(page.locator(".fever-print")).toContainText("100.4°F");
});

test("no forecast or put-off words on any Spanish page, except lines that say no/nunca", async ({ page }) => {
  const BAD = /pronóstic|predic|se espera que|aumentará|subirá|pospon|posterg|retras|demor|\bomit|saltar(se)? la quimio|salte la quimio/i;
  for (const r of ROUTES) {
    await page.goto(r);
    const lines = (await page.locator(".es-root").innerText()).split(/(?<=[.!?])\s+|\n/);
    const hits = lines.filter((l) => BAD.test(l) && !/\b(no|nunca|ni)\b/i.test(l));
    expect(hits, r).toEqual([]);
  }
});

test("start → plan → day → share in Spanish, keyboard only", async ({ page }) => {
  await page.goto("/es/start");
  await page.keyboard.press("Tab"); // skip link
  await page.getByLabel("Fecha de quimio", { exact: true }).fill("2026-12-14");
  await page.getByLabel("Código postal").fill("94110");
  await page.getByRole("button", { name: "Mostrar mi plan" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/plan\?/);
  await expect(page.getByRole("heading", { name: "Días de más cuidado" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Esta semana" })).toBeVisible();
  const dayLink = page.locator("a.row").first();
  await dayLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/day\/\d{4}-\d{2}-\d{2}\?/);
  await expect(page.getByRole("heading", { name: "Por qué este día está marcado" })).toBeVisible();
  await page.getByRole("link", { name: /Volver a mi plan/ }).click();
  await page.getByRole("link", { name: "Enviar a mi ayudante" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/es\/share\?/);
  await page.getByRole("button", { name: "Crear un enlace" }).focus();
  await page.keyboard.press("Enter");
  const link = page.getByTestId("share-url");
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByRole("heading", { name: "Usted está ayudando a alguien durante la quimio" })).toBeVisible();
  await expect(page.locator("#fever")).toContainText("38°C");
});

test("the Spanish share page says how long the link lasts and has no stop button", async ({ page }) => {
  await page.goto(`/es/share?${Q}`);
  await page.getByRole("button", { name: "Crear un enlace" }).click();
  await expect(page.getByTestId("share-url")).toBeVisible();
  await expect(page.getByTestId("share-expiry")).toContainText("Para dejar de compartir antes, haga un plan nuevo");
  await expect(page.getByRole("button", { name: "Dejar de compartir" })).toHaveCount(0);
});

test("the photo/text reader shows Spanish errors and notes, never English", async ({ page }) => {
  await page.goto("/es/start");
  await page.getByLabel("O pegue sus fechas aquí").fill("hola, nada de fechas aquí");
  await page.getByRole("button", { name: "Leer mis fechas" }).click();
  const err = page.locator("p.err[role=alert]");
  await expect(err).toBeVisible();
  const text = (await err.innerText()).toLowerCase();
  expect(text).not.toMatch(/\b(please|your|dates|photo|type)\b/);
});

test("a bad ZIP shows a Spanish error, not English", async ({ page }) => {
  await page.goto("/es/plan?d1=2026-12-14&z=1234");
  await expect(page).toHaveURL(/\/es\/start\?error=/);
  await expect(page.locator("p.err[role=alert]")).toContainText("código postal");
  await expect(page.locator("p.err[role=alert]")).not.toContainText("Please");
});

test("the care-team number is saved on this phone only and the call button appears", async ({ page }) => {
  await page.goto(`/es/plan?${Q}`);
  await page.getByRole("button", { name: "Agregar el número de mi equipo de atención" }).click();
  await page.getByLabel("Número de teléfono del equipo de atención").fill("5550100");
  await page.getByRole("button", { name: "Guardar número" }).click();
  await expect(page.getByRole("link", { name: "Llamar a mi equipo de atención" })).toHaveAttribute("href", "tel:5550100");
});

test("start page: photo card is Spanish and says the photo goes to an AI reader", async ({ page }) => {
  await page.goto("/es/start");
  await expect(page.getByTestId("photo-privacy")).toContainText("Claude");
  await expect(page.getByTestId("photo-privacy")).toContainText("no");
});

test("language links: Spanish → English page, and back", async ({ page }) => {
  await page.goto(`/es/plan?${Q}`);
  await page.locator(".sub a[lang='en']").click();
  await expect(page).toHaveURL(/\/plan\?demo=sam/);
  await expect(page.getByRole("heading", { name: "Sam’s next 3 weeks" })).toBeVisible();
});

test("English pages still work and keep lang=en", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: /Know which days/ })).toBeVisible();
});

const ALWAYS = /Una infección grave puede pasar cualquier día, no solo los días marcados\. ¿Fiebre de 100\.4°F \(38°C\) o más, escalofríos o se siente muy mal\? Llame ya a su equipo de atención, de día o de noche\./;

test("the always line (serious infections any day, call now) is on the plan, a day, the print sheet and the home page", async ({ page }) => {
  for (const r of [`/es/plan?${Q}`, `/es/day/2026-12-21?${Q}`, `/es/plan/print?${Q}`, "/es"]) {
    await page.goto(r);
    const line = page.getByTestId("always-line-es").first();
    await expect(line, r).toBeVisible();
    await expect(line, r).toHaveText(ALWAYS);
  }
});

test("an unmarked day still shows the always line and does not say it is safe", async ({ page }) => {
  // A day with nothing marked: the page must say what it is (not safe) and still carry the always line.
  await page.goto("/es/day/2026-12-20?d=2026-11-20&z=94110&o=no");
  const text = await page.locator(".es-root").innerText();
  expect(text).toContain("Esto no quiere decir que esté a salvo");
  await expect(page.getByTestId("always-line-es").first()).toHaveText(ALWAYS);
  expect(reassuringEs(text)).toEqual([]);
});

test("the Spanish helper view (opened from a share link) shows the always line", async ({ page, browser }) => {
  await page.goto(`/es/share?${Q}`);
  await page.getByRole("button", { name: "Crear un enlace" }).click();
  const href = (await page.getByTestId("share-url").getAttribute("href")) ?? "";
  const context = await browser.newContext({ viewport: page.viewportSize() ?? { width: 375, height: 800 } });
  const helper = await context.newPage();
  await helper.goto(href);
  await expect(helper.getByRole("heading", { name: "Usted está ayudando a alguien durante la quimio" })).toBeVisible();
  await expect(helper.getByTestId("always-line-es").first()).toHaveText(ALWAYS);
  await context.close();
});

test("no reassuring words on any Spanish page (safe, a salvo, tranquilo, no se preocupe, todo bien…)", async ({ page }) => {
  for (const r of ROUTES) {
    await page.goto(r);
    const text = await page.locator(".es-root").evaluate((el) => {
      const c = el.cloneNode(true) as HTMLElement;
      c.querySelectorAll("style, script").forEach((n) => n.remove());
      return c.innerText;
    });
    expect(reassuringEs(text), r).toEqual([]);
  }
});
