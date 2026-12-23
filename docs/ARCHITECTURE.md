# Architecture — Low Days

Next.js 16 (App Router) + TypeScript strict + zod. Hand-made CSS (tokens from DESIGN.md). Port 3050.
`LD_DATA=sample|live` (default sample). `LD_TODAY=YYYY-MM-DD` overrides "today" (Pacific time otherwise).

## Data flow
```
data pipeline (outside git)  ->  public-data/research/*.csv  (county_week, state_week, overlap)
                                  lib/data/readings.ts reads them when LD_DATA=live
cited rules                  ->  lib/rules/*.json + lib/rules/matcher.ts  (drugs -> regimen -> window)
                                  /api/read-calendar (photo -> dates)
app                          ->  lib/schema (contracts) -> lib/plan/buildDays (pure) -> pages
```
`buildDays(cycles, readings, { today, oxaliplatin, careTeamWindow })` is pure: same input, same output. No network, no clock.
State priority: extra_care > chemo > low_count / care_team_low > later_possible > cold > virus_only > cant_tell > none.
Virus reading: the county first, else the state (`fallbackFrom: "county"`). Weekly only, no forecast; days past the newest week reuse it.
Freshness: ≤7 days fresh, 8–14 "a little old", >14 "can't tell".

## Plan state
In the page address (`d1..d3` or `d`, `z`, `o`, `w`, `x`, `demo=sam`). Nothing is stored for a normal plan.
Share (stateless since the H1 fix, Dec 19; the host is Vercel with a read-only disk and many instances, so there is NO server store, NO database and NO account):
- `/share` works the plan out on the server like `/plan` does (the dates and ZIP are already in that page's address), turns it into a weekday-and-mark snapshot (`lib/share/snapshot.ts`: weekday 0–6, a mark, an "also" tag, a sample flag and one clinic line; no ZIP, county, calendar dates, name, phone or photo) and hands it to the browser.
- The browser (`components/share/ShareLink.tsx` + `lib/share/link.ts`) packs the snapshot with a made-at time and an expiry (30 days) into a short JSON string, locks it with AES-GCM (WebCrypto, random 256-bit key and 96-bit IV per link) and builds `https://<host>/p#1.<lockedPlan>.<key>` (Spanish: `/es/p#…`). Everything after the `#` is never sent to a server by a browser, so the host's logs, the CDN and this app never see the plan or the key. It is about 400–700 characters.
- `/p` and `/es/p` are static pages (`components/share/HelperView.tsx`) that unlock the fragment in the helper's browser, check the shape (`isSharedPlan`) and the expiry, and show weekday names and marks. A wrong, cut-off, changed or expired link gets the same friendly "We can't find that plan." page (HTTP 200: the server cannot know). Needs a secure page (https or localhost) for `crypto.subtle`.
- Honest limits: the link IS the plan. Anyone who has the whole link can read it until it expires, and a link that was already sent cannot be turned off (there is no server copy to erase). The page says so: "Anyone with this link can see it until it expires on <date>. To stop sooner, make a new plan and don't send the old link." The 30-day expiry is checked in the helper's browser, so it is a courtesy, not a lock.
- Old `/p/<code>` links give the friendly 404. `/api/share` and `/api/share/<code>` answer 410 JSON. `public/sw.js` never caches `/p`, `/share`, `/api`.

## Routes
`/` `/start` `/plan` `/plan/print` `/day/[date]` `/share` `/p` (+ `/p/[code]` = old links, 404) `/method` `/research` `/data` `/about` + `/api/zip/[zip]` `/api/share` `/api/share/[code]` (both 410 now) `/api/read-calendar` `/data/files/[name]`.
G2 adds `/plan/helpers` (editable helper texts, sms: links) · `/plan/questions` (printable care-team questions) · `/offline` · `/manifest.webmanifest`.

## Do-it-for-me tools + phone app (G2)
- Reminders (.ics + Google links), helper texts and care-team questions are built in the browser from the plan's own days (`lib/plan/{runs,reminders,helperTexts,questions}.ts`). No server stores dates; the .ics holds no ZIP and no chemo dates, only the low-count days (they need no virus reading; the newest High reading is a dated line).
- PWA: `app/manifest.ts`, `public/sw.js` (hand-written, no deps), `components/plan/{RegisterSw,SavePlanLocally,OfflineOpen}.tsx`. The helper keeps the shell, pages the person opened and the plan's address ON THIS PHONE; it never caches `/api`, `/p`, `/share`, `/data/files/` (and the `/es` twins). "Remove my saved plan from this phone" clears localStorage and all `ld-*` caches.
- Home hero strings live in `lib/i18n/actions.ts` (`act.hero`), not `ui.home`, so the Spanish strings type is untouched.

## Checks (merge gate)
`npx tsc --noEmit` → `npx vitest run` → `npx next build` → `npx next start -p 3050` + `npx playwright test` (375 + 1440, axe, keyboard path) → `node scripts/check-sources.mjs` (needs network).

## Headers and error pages (H1 round, Dec 19)
- `lib/http/headers.ts` is the one list, used by `next.config.ts` (`poweredByHeader: false`). Every route: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` (camera, microphone, geolocation, payment, usb off) and the safe CSP subset `frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'` (a strict `script-src` needs per-request nonces; not used).
- Private pages (`/plan`, `/plan/*` incl. print, `/day/*`, `/start`, `/share`, `/p`, `/api/share/*` and the `/es` twins) add `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`, `Cache-Control: private, no-store`: their addresses carry chemo dates and a ZIP. The plan and share pages say so in plain words (`ui.plan.addressNote`).
- `app/error.tsx`, `app/es/error.tsx`, `app/global-error.tsx`: a calm sentence, "Try again", a home link and the fever line; never an error message or stack.
- Tests: `tests/unit/headers.test.ts` (config), `tests/e2e/headers.spec.ts` (live), `tests/e2e/share.spec.ts` (share in one browser, open in a NEW browser, expired/changed links).
