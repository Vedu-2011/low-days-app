import { Fragment, type ReactNode } from "react";
import { Range, WithRange } from "../../research/_components/N";
import { num } from "../../research/_lib/numbers";

/** One number token in a Spanish string: {n:id} one number, {r:id} its range, {w:id} number with range. */
const TOKEN = /\{([nrw]):([A-Za-z0-9_.\-]+)\}/g;

/** Splits a Spanish string into text and number pieces. Pure, so a test can read the ids without rendering. */
export function parseRich(text: string): Array<{ text: string } | { kind: "n" | "r" | "w"; id: string }> {
  const out: Array<{ text: string } | { kind: "n" | "r" | "w"; id: string }> = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    out.push({ kind: m[1] as "n" | "r" | "w", id: m[2] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** The English "billion" is the only English word numbers.json prints in a display. */
export function esDisplay(display: string): string {
  return display.replace(/ billion$/, " mil millones");
}

/** A number in a Spanish page. Same data-n attribute as the English <N>, so a test reads both the same way. */
export function NEs({ id }: { id: string }) {
  return <span data-n={id}>{esDisplay(num(id).display)}</span>;
}

/** Renders a Spanish string with its number tokens filled in from numbers.json. */
export function Rich({ text }: { text: string }): ReactNode {
  return (
    <>
      {parseRich(text).map((p, i) => (
        <Fragment key={i}>
          {"text" in p ? p.text : p.kind === "n" ? <NEs id={p.id} /> : p.kind === "r" ? <Range id={p.id} /> : <WithRange id={p.id} />}
        </Fragment>
      ))}
    </>
  );
}

