/**
 * Response headers for the whole site (REVIEW-R3 M1, M2). Kept in one file so a test can read them without starting Next.
 * Next applies every matching rule; when two rules set the same key the later rule wins, so the private rules come last.
 */
export interface Header { key: string; value: string }

/** The safe part of a Content-Security-Policy. A strict script-src needs per-request nonces, which this app does not use. */
export const CSP = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";

export const SITE_HEADERS: Header[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Content-Security-Policy", value: CSP },
];

/**
 * Pages whose address holds chemo dates, a ZIP or a shared plan: keep them out of search engines, out of Referer headers
 * and out of caches.
 */
export const PRIVATE_HEADERS: Header[] = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Cache-Control", value: "private, no-store" },
];

/** Same private pages in both languages. "/p" is the helper page (the plan is after the # and never reaches the server). */
const PRIVATE_PATHS = ["/plan", "/plan/:path*", "/day/:path*", "/start", "/share", "/p", "/p/:path*"];
export const PRIVATE_SOURCES: string[] = [...PRIVATE_PATHS, ...PRIVATE_PATHS.map((p) => `/es${p}`), "/api/share/:path*"];

export function siteHeaderRules(): { source: string; headers: Header[] }[] {
  return [
    { source: "/:path*", headers: SITE_HEADERS },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0" }, { key: "Service-Worker-Allowed", value: "/" }] },
    ...PRIVATE_SOURCES.map((source) => ({ source, headers: PRIVATE_HEADERS })),
  ];
}
