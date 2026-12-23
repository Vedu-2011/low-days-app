// Records the short silent loops of the REAL app that the home page shows, and the still picture of the 3D calendar block.
// Every frame is a 2x screenshot at a scripted moment, so the clips are sharp. All dates and the ZIP belong to a made-up patient.
// Needs a server with the sample data and ffmpeg:
//   LD_DATA=sample LD_TODAY=2026-12-18 npx next start -p 3122   then   node scripts/record-clips.mjs [baseUrl] [only,these,names]
// Output: public/clips/<name>.mp4 (H.264, no sound) + <name>.jpg (first frame), public/clips/calendar-block.png
import { chromium } from "playwright";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import { join } from "node:path";

const run = promisify(execFile);
const BASE = process.argv[2] ?? "http://localhost:3122";
const ONLY = process.argv[3]?.split(",");
const OUT = "public/clips";
const FPS = 24;
const VIEW = { width: 400, height: 500 };
const W = 560, H = 700;
const HOLD = 0.9, MOVE = 1.0;
mkdirSync(OUT, { recursive: true });

// a stop is a CSS selector to bring near the top, or { fill: selector, value } to type into a field that is on screen
const form = ["#d1", { fill: "#d1", value: "2026-12-14" }, { fill: "#d2", value: "2026-12-28" }, "#z", { fill: "#z", value: "94102" }, "form button[type=submit]"];
const CLIPS = [
  { name: "step-dates", path: "/start", stops: form },
  { name: "step-check", path: "/plan?demo=sam", stops: ["section[aria-labelledby=mc]", "section[aria-labelledby=vb]", "a.row.s-extra"] },
  { name: "step-print", path: "/plan/print?demo=sam", stops: ["h1", "table"] },
  { name: "tool-remind", path: "/plan?demo=sam", stops: ["section.do-it", "section.do-it > :nth-child(3)"] },
  { name: "tool-helpers", path: "/plan/helpers?demo=sam", stops: ["h1", "textarea"] },
  { name: "tool-questions", path: "/plan/questions?demo=sam", stops: ["h1", "ol, ul.q, main li"] },
  { name: "es-step-dates", path: "/es/start", stops: form },
  { name: "es-step-check", path: "/es/plan?demo=sam", stops: ["section[aria-labelledby=mc]", "section[aria-labelledby=vb]", "a.row.s-extra"] },
  { name: "es-step-print", path: "/es/plan/print?demo=sam", stops: ["h1", "table"] },
  { name: "es-tool-share", path: "/es/share?demo=sam", stops: ["h1", "#priv-h"] },
];
const CLEAN = `header.top,.skip,nextjs-portal{display:none!important} *{animation:none!important;transition:none!important;scroll-behavior:auto!important;caret-color:transparent!important}`;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

async function record(browser, clip) {
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, serviceWorkers: "block", reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(BASE + clip.path, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: CLEAN });
  await page.evaluate(() => document.fonts.ready);
  const dir = mkdtempSync(join(tmpdir(), `clip-${clip.name}-`));
  let n = 0;
  const shot = async () => { await page.screenshot({ path: join(dir, `${String(n++).padStart(4, "0")}.jpg`), type: "jpeg", quality: 90 }); };
  // identical frames are copied by ffmpeg from a list, so a hold costs one screenshot
  const list = [];
  const hold = async (s) => { await shot(); list.push([n - 1, s]); };
  const yOf = (sel) => page.evaluate((q) => {
    const el = [...document.querySelectorAll(q)].find((e) => e.getBoundingClientRect().height > 0);
    if (!el) throw new Error(`no element for ${q}`);
    const max = document.documentElement.scrollHeight - innerHeight;
    return Math.max(0, Math.min(max, Math.round((el.closest(".field") ?? el).getBoundingClientRect().top + scrollY - 1)));
  }, sel);
  const moveTo = async (to) => {
    const from = await page.evaluate(() => scrollY);
    if (Math.abs(to - from) < 4) return;
    const frames = Math.round(MOVE * FPS);
    for (let f = 1; f <= frames; f++) { await page.evaluate((y) => scrollTo(0, y), from + (to - from) * ease(f / frames)); await shot(); list.push([n - 1, 1 / FPS]); }
  };
  let first = true;
  for (const stop of clip.stops) {
    if (typeof stop === "string") {
      const y = await yOf(stop);
      if (first) await page.evaluate((v) => scrollTo(0, v), y); else await moveTo(y);
      first = false;
      await hold(HOLD);
    } else {
      const y = await page.evaluate(() => scrollY);
      const steps = stop.value.includes("-") ? [stop.value] : [...stop.value].map((_, i) => stop.value.slice(0, i + 1));
      for (const v of steps) { await page.fill(stop.fill, v); await page.evaluate((k) => scrollTo(0, k), y); await hold(steps.length > 1 ? 0.14 : 0.55); }
    }
  }
  await ctx.close();
  const concat = join(dir, "list.txt");
  const file = (i) => `file '${join(dir, `${String(i).padStart(4, "0")}.jpg`)}'`;
  writeFileSync(concat, list.map(([i, s]) => `${file(i)}\nduration ${s.toFixed(4)}`).join("\n") + `\n${file(n - 1)}\n`);
  const size = `scale=${W}:${H}:flags=lanczos`;
  await run("ffmpeg", ["-nostdin", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", concat, "-vf", `${size},fps=${FPS}`, "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", join(OUT, `${clip.name}.mp4`)]);
  await run("ffmpeg", ["-nostdin", "-loglevel", "error", "-y", "-i", join(dir, "0000.jpg"), "-vf", size, "-q:v", "4", join(OUT, `${clip.name}.jpg`)]);
  console.log(`${clip.name}: ${list.reduce((a, [, s]) => a + s, 0).toFixed(1)} s`);
}

/** The still that phones, reduced motion and no-WebGL see: the live scene on a clear background. */
async function still() {
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
  await page.goto(BASE + "/");
  await page.locator(".hm-stage.is-live").waitFor({ timeout: 20000 });
  await page.addStyleTag({ content: `html,body,main{background:none!important} body *{visibility:hidden!important} .hm::before{display:none!important}
    .hm-canvas,.hm-canvas *{visibility:visible!important} .hm-block,.hm-block-in{position:static!important;transform:none!important} .hm-canvas{position:fixed!important;inset:auto!important;left:0!important;top:0!important;width:1000px!important;height:900px!important;z-index:99}` });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, "calendar-block.png"), clip: { x: 0, y: 0, width: 1000, height: 900 }, omitBackground: true });
  await browser.close();
  console.log("calendar-block.png");
}

const want = (n) => !ONLY || ONLY.includes(n);
const browser = await chromium.launch();
const results = await Promise.allSettled([...(want("calendar-block") ? [still()] : []), ...CLIPS.filter((c) => want(c.name)).map((c) => record(browser, c))]);
await browser.close();
const bad = results.filter((r) => r.status === "rejected");
bad.forEach((r) => console.error(String(r.reason).slice(0, 300)));
process.exit(bad.length ? 1 : 0);
