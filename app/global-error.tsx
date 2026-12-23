"use client";
import { en } from "@/lib/i18n/en";
import { ui } from "@/lib/i18n/ui";

/** Last resort when even the page frame breaks. Plain words, no styles needed, the fever line stays. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: "2rem", maxWidth: "40rem", lineHeight: 1.5, fontSize: "1.125rem" }}>
        <main>
          <h1>{ui.errorPage.title}</h1>
          <p>{ui.errorPage.body}</p>
          <p><button type="button" onClick={reset} style={{ fontSize: "1.125rem", padding: "0.75rem 1.25rem" }}>{ui.errorPage.retry}</button></p>
          <p><b>{en["fever-1"]}</b> {en["fever-2"]}</p>
        </main>
      </body>
    </html>
  );
}
