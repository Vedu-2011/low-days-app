import { ANTHROPIC_RETENTION_URL, readerEn, readerEs } from "@/lib/reader/strings";

/** headingLevel 2 is for a card that comes right after the page's h1 (no skipped level). What happens to a photo, in the exact words of what the build does (it is sent once to Claude, we never save it, and Claude may keep it for a limited time). */
export default function PhotoPrivacyCard({ lang = "en", headingLevel = 3 }: { lang?: "en" | "es"; headingLevel?: 2 | 3 }) {
  const t = lang === "es" ? readerEs : readerEn;
  return (
    <aside className="card" aria-labelledby="rd-priv-h" data-testid="photo-privacy">
      {headingLevel === 2
        ? <h2 id="rd-priv-h" style={{ font: "700 1.25rem/1.4 var(--body)", margin: "0 0 8px" }}>{t["rd-priv-title"]}</h2>
        : <h3 id="rd-priv-h">{t["rd-priv-title"]}</h3>}
      <p>{t["rd-priv-1"]}</p>
      <p>{t["rd-priv-keep"]} <a href={ANTHROPIC_RETENTION_URL} target="_blank" rel="noreferrer">{t["rd-priv-link"]}</a></p>
      <p>{t["rd-priv-2"]}</p>
      <p className="src">{t["rd-priv-3"]}</p>
    </aside>
  );
}
