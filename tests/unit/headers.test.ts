import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";
import { siteHeaderRules, CSP } from "@/lib/http/headers";

type Rule = { source: string; headers: { key: string; value: string }[] };

/** What a browser would get for a path: every matching rule, the later one winning for a repeated key (how Next merges them). */
function merged(rules: Rule[], path: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rules) {
    const re = new RegExp(`^${r.source.replace(/\/:path\*/g, "(?:/.*)?").replace(/\/:code\*/g, "(?:/.*)?")}$`);
    if (re.test(path)) for (const h of r.headers) out[h.key] = h.value;
  }
  return out;
}

describe("security headers (REVIEW-R3 M1, M2)", async () => {
  const rules = (await nextConfig.headers?.()) as Rule[];
  it("the config serves the shared rules and hides X-Powered-By", () => {
    expect(rules).toEqual(siteHeaderRules());
    expect(nextConfig.poweredByHeader).toBe(false);
  });
  it.each(["/", "/es", "/about", "/method", "/data", "/research", "/api/health", "/data/files/x.csv", "/es/method"])("%s has the site headers", (p) => {
    const h = merged(rules, p);
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["Permissions-Policy"]).toMatch(/camera=\(\).*microphone=\(\).*geolocation=\(\)/);
    expect(h["Content-Security-Policy"]).toBe(CSP);
    expect(h["X-Robots-Tag"]).toBeUndefined();
  });
  it("the CSP blocks framing, plug-ins, a changed base and outside form posts", () => {
    for (const part of ["frame-ancestors 'none'", "base-uri 'self'", "object-src 'none'", "form-action 'self'"]) expect(CSP).toContain(part);
  });
  it.each(["/plan", "/plan/print", "/plan/questions", "/plan/helpers", "/day/2026-12-21", "/start", "/share", "/p", "/p/abc", "/es/plan", "/es/plan/print", "/es/day/2026-12-21", "/es/start", "/es/share", "/es/p", "/api/share/x"])("%s is private: noindex, no referrer, no store", (p) => {
    const h = merged(rules, p);
    expect(h["Referrer-Policy"]).toBe("no-referrer");
    expect(h["X-Robots-Tag"]).toBe("noindex, nofollow");
    expect(h["Cache-Control"]).toBe("private, no-store");
    expect(h["X-Frame-Options"]).toBe("DENY"); // the site rule still applies
    expect(h["Content-Security-Policy"]).toBe(CSP);
  });
});
