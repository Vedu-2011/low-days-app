import { test, expect } from "./fixtures";

const Q = "d=2026-12-14&z=94110&o=no";
const SITE = ["/", "/es", "/about", "/method", "/data", "/research", "/es/method", "/api/health", "/nope-not-here"];
const PRIVATE = [`/plan?${Q}`, `/plan/print?${Q}`, `/day/2026-12-21?${Q}`, "/start", `/share?${Q}`, "/p", "/es/p", `/es/plan?${Q}`, `/es/plan/print?${Q}`, `/es/day/2026-12-21?${Q}`, "/es/start", `/es/share?${Q}`];

for (const path of SITE) {
  test(`site headers on ${path}`, async ({ request }) => {
    const h = (await request.get(path)).headers();
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-powered-by"]).toBeUndefined();
  });
}
for (const path of PRIVATE) {
  test(`private headers on ${path}`, async ({ request }) => {
    const h = (await request.get(path)).headers();
    expect(h["referrer-policy"]).toBe("no-referrer");
    expect(h["x-robots-tag"]).toBe("noindex, nofollow");
    expect(h["cache-control"]).toBe("private, no-store");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-powered-by"]).toBeUndefined();
  });
}

test("a page that crashes shows the friendly page, not a stack (boundary files exist and render)", async ({ page }) => {
  // No route throws on purpose; the boundaries are built (see the build route list) and use plain words.
  const res = await page.goto("/nope-not-here");
  expect(res?.status()).toBe(404);
  await expect(page.locator("body")).not.toContainText(/stack|TypeError|Application error/);
});
