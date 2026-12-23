// Prints the HTTP status of every source_url in lib/rules/rules.json (plus the CDC data link).
// Run by hand, needs network:  node scripts/check-sources.mjs
import fs from "node:fs";

const raw = JSON.parse(fs.readFileSync(new URL("../lib/rules/rules.json", import.meta.url), "utf8"));
const rules = Array.isArray(raw) ? raw : raw.rules;
const urls = [...new Set([...rules.map((r) => r.source_url).filter(Boolean), "https://data.cdc.gov/d/ymmh-divb"])].sort();

let bad = 0;
for (const url of urls) {
  try {
    const res = await fetch(url, { redirect: "follow", headers: { "user-agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36", accept: "text/html,application/xhtml+xml", "accept-language": "en-US,en;q=0.9" }, signal: AbortSignal.timeout(20000) });
    console.log(res.status, url);
    if (res.status >= 400) bad++;
  } catch (e) {
    console.log("ERR", url, String(e));
    bad++;
  }
}
console.log(bad ? `${bad} link(s) need a look` : "all links open");
process.exit(bad ? 1 : 0);
