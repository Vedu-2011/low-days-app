import fs from "node:fs";
import { type Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { bannedHits } from "../banned-en";
import { reassuringEs } from "../es/_reassure";

// Judge round 3, "fix first": no false reassurance, and reminders for real typed dates. Runs on the sample server
// (LD_TODAY=2026-12-18) and, with LD_E2E_LIVE=1, on a live-data server (LD_TODAY=2026-12-23). Made-up plans only.
const LIVE = !!process.env.LD_E2E_LIVE;
const CHEMO = "d=2026-12-15&z=94110&o=no"; // day 7 to 12 = Dec 22 to 27
const body = (page: Page) => page.locator("main").innerText();
const heading = (page: Page) => page.getByRole("heading", { level: 2, name: /^Most careful days/ });

test("the banner shows the whole low-count range, never a cut list", async ({ page }) => {
  for (const [w, range] of [["9-12", /Dec 24 – \w+ Dec 27/], ["8-12", /Dec 23 – \w+ Dec 27/], ["", /Dec 2[23] – \w+ Dec 27/]] as const) {
    await page.goto(`/plan?${CHEMO}&w=${w}`);
    await expect(heading(page)).toHaveText(range);
  }
  await page.goto("/plan?d=2026-12-15,2026-12-29&z=94110&o=no");
  await expect(heading(page)).toHaveText(/Dec 27.*Jan 5 – \w+ Jan 10/);
});

for (const x of ["ABVD", "TCHP", "Keytruda", "chemo", "FOLFOX, Neulasta", "TC + Neulasta"]) {
  test(`"${x}" keeps the usual days marked and says to ask the care team (plan, day, print, Spanish)`, async ({ page }) => {
    const q = `${CHEMO}&x=${encodeURIComponent(x)}`;
    await page.goto(`/plan?${q}`);
    await expect(page.getByTestId("drug-note").first()).toContainText("Ask your care team for your exact low days");
    await expect(heading(page)).toHaveText(/Dec 27/);
    expect(await body(page)).not.toMatch(/No extra-care days are marked/i);
    expect(bannedHits(await body(page))).toEqual([]);
    await expect(page.getByRole("button", { name: "Add to my calendar" })).toBeVisible();
    for (const path of ["/day/2026-12-24", "/plan/print"]) {
      await page.goto(`${path}?${q}`);
      await expect(page.locator("main"), path).toContainText("Low counts");
      await expect(page.getByTestId("drug-note").first(), path).toBeVisible();
    }
    await page.goto(`/es/plan?${q}`);
    await expect(page.getByTestId("drug-note").first()).toContainText("equipo de atención");
    expect(reassuringEs(await body(page))).toEqual([]);
  });
}

test("reminder and helper texts for real typed dates: the file, the dates, and what is not known", async ({ page }) => {
  await page.goto(`/plan?${CHEMO}`);
  await expect(page.getByTestId("no-reading").first()).toContainText("can’t tell about the virus");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Add to my calendar" }).click()]);
  const flat = fs.readFileSync((await download.path())!, "utf8").replace(/\r\n /g, "");
  expect(flat).toContain("DTEND;VALUE=DATE:20261228");
  expect(flat).toContain("can’t tell about the virus");
  expect(flat).toContain("100.4");
  expect(flat).not.toMatch(/94110|ZIP|Extra care/);
  if (LIVE) expect(flat).not.toContain("SAMPLE");
  expect(bannedHits(flat)).toEqual([]);
  await page.getByRole("link", { name: "Write my texts" }).click();
  await expect(page.locator(".helper-text").first().getByRole("textbox")).toHaveValue(/Dec 27/);
});

test("no day later than the newest CDC week shows a virus level", async ({ page }) => {
  for (const day of ["2026-12-24", "2026-12-29"]) {
    await page.goto(`/day/${day}?${CHEMO}`);
    await expect(page.locator("main")).toContainText(/No CDC reading for this day/i);
    expect(await body(page)).not.toMatch(/Extra care day|high near you this week/i);
  }
});

test("a High virus is given by name with its own CDC week", async ({ page }) => {
  test.skip(LIVE, "the live level changes every week");
  await page.goto("/plan?demo=sam");
  await expect(page.getByTestId("no-reading").first()).toContainText("Flu was High in the CDC week of Dec 6.");
  expect(await page.getByTestId("no-reading").first().innerText()).not.toMatch(/COVID was|RSV was/);
});

test("low days that cross or follow the 3 weeks are on the plan, the print sheet and in the reminders", async ({ page }) => {
  const last = LIVE ? "2027-01-02" : "2026-12-29"; // its low days start inside the 3 weeks and end after them
  const end = LIVE ? "Jan 14" : "Jan 10";
  for (const path of ["/plan/print", "/es/plan/print"]) {
    await page.goto(`${path}?d=${last}&z=94110&o=no`);
    await expect(page.locator("tbody tr")).toHaveCount(7); // chemo day + 6 low days
  }
  await page.goto(`/plan/print?d=${last}&z=94110&o=no`);
  await expect(page.locator("tbody")).toContainText(end);
  await page.goto(`/plan?d=2027-01-12&z=94110&o=no`);
  await expect(page.getByTestId("low-after")).toContainText("Jan 19 – Sun Jan 24");
  await expect(page.getByRole("button", { name: "Add to my calendar" })).toBeVisible();
});

test("cisplatin with only later days left: the plan and the helper page name those days", async ({ page }) => {
  const q = "d=2026-12-08&z=94110&o=no&x=cisplatino&w=";
  for (const path of ["/plan", "/plan/helpers"]) {
    await page.goto(`${path}?${q}`);
    await expect(page.locator("main")).toContainText("counts may be lowest on later days");
    expect(await body(page)).not.toMatch(/no reminders to make|no texts to write/);
  }
});

test("a very old reading says can't tell, with its year, on the plan and the print sheet", async ({ page }) => {
  test.skip(!LIVE, "needs the live county data");
  for (const path of ["/plan", "/plan/print", "/es/plan"]) {
    await page.goto(`${path}?d=2026-12-19&z=43952&o=no`);
    const text = await body(page);
    expect(text, path).toMatch(/too old to use|demasiado antigua/);
    expect(text, path).toMatch(/Dec 28, 2025|2025/);
  }
});

test("a chemo date months away: its low days are named on the plan, the helper page and the print sheet", async ({ page }) => {
  for (const path of ["/plan", "/plan/print"]) {
    await page.goto(`${path}?d=2027-05-01&z=94110&o=no`);
    await expect(page.getByTestId("low-after"), path).toContainText("Sat May 8 – Thu May 13");
  }
  await page.goto("/plan/helpers?d=2027-05-01&z=94110&o=no");
  await expect(page.locator("main")).toContainText("Sat May 8 – Thu May 13");
  await page.goto("/plan?d=2027-12-10&z=94110&o=no"); // a mistyped year: the plan shows which year it means
  await expect(page.getByTestId("low-after")).toContainText("Fri Dec 17 2027 – Wed Dec 22 2027");
  await page.goto("/es/plan?d=2027-05-01&z=94110&o=no");
  await expect(page.getByTestId("low-after")).toBeVisible();
});

test("a shared plan says when more low-count days come after the days it shows", async ({ page }) => {
  for (const [path, words] of [["/share", /More low-count days may come after/], ["/es/share", /Puede haber más días de defensas bajas/]] as const) {
    for (const [d, more] of [["2027-01-12", 1], [LIVE ? "2026-12-19" : "2026-12-15", 0]] as const) {
      await page.goto(`${path}?d=${d}&z=94110&o=no`);
      await page.getByRole("button", { name: path === "/share" ? "Make a link" : "Crear un enlace" }).click();
      const href = (await page.getByTestId("share-url").getAttribute("href")) ?? "";
      await page.goto("about:blank");
      await page.goto(href);
      await expect(page.locator("main li.day").first()).toBeVisible();
      await expect(page.getByTestId("share-more")).toHaveCount(more);
      if (more) await expect(page.getByTestId("share-more")).toHaveText(words);
    }
  }
});
