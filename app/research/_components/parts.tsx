import type { ReactNode } from "react";
import s from "./research.module.css";
import { N, Range } from "./N";
import { num } from "../_lib/numbers";

/** A table that scrolls sideways on a phone and can be reached with the keyboard. */
export function Table({ label, children }: { label: string; children: ReactNode }) {
  return <div className={`tw ${s.tableWrap}`} tabIndex={0} role="region" aria-label={label}><table className="nums">{children}</table></div>;
}

export function Figure({ file, w, h, alt, children }: { file: string; w: number; h: number; alt: string; children: ReactNode }) {
  return (
    <figure className={s.fig}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/data/files/${file}`} width={w} height={h} alt={alt} loading="lazy" />
      <figcaption>{children}</figcaption>
    </figure>
  );
}

export function Note({ children }: { children: ReactNode }) { return <div className={s.note}>{children}</div>; }
export function Stat({ big, children }: { big: ReactNode; children: ReactNode }) { return <div className={s.stat}><b>{big}</b><span>{children}</span></div>; }
export function Stats({ children }: { children: ReactNode }) { return <div className={s.big}>{children}</div>; }
export interface BarRow {
  /** What the bar is called. */
  label: ReactNode;
  /** A numbers.json id. If `${id}.lo` and `${id}.hi` exist and `range` is set, the 95% range is drawn and printed. */
  id: string;
  range?: boolean;
}
export interface BarGroup { title?: string; rows: BarRow[] }

/**
 * A bar chart made of a list, so a screen reader reads "label, value (range)" and every number comes from numbers.json.
 * `max` is the value at the right-hand end: 100 for percents, 1 for a correlation.
 */
export function BarChart({ caption, label, groups, max = 100 }: { caption: ReactNode; label: string; groups: BarGroup[]; max?: number }) {
  const pos = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  return (
    <figure className={s.chartFig}>
      {groups.map((g, gi) => (
        <div key={gi} className={s.chartGroup}>
          {g.title && <p className={s.chartTitle}><b>{g.title}</b></p>}
          <ul className={s.chart} aria-label={g.title ? `${label}: ${g.title}` : label}>
            {g.rows.map((r) => {
              const lo = r.range ? num(`${r.id}.lo`).value : null;
              const hi = r.range ? num(`${r.id}.hi`).value : null;
              return (
                <li key={r.id}>
                  <span className={s.cLabel}>{r.label}</span>
                  <span className={s.cValue}>
                    <N id={r.id} />
                    {r.range && <> (<Range id={r.id} />)</>}
                  </span>
                  <span className={s.cTrack} aria-hidden="true">
                    <span className={s.cFill} style={{ width: pos(num(r.id).value) }} />
                    {lo !== null && hi !== null && <span className={s.cRange} style={{ left: pos(lo), width: pos(hi - lo) }} />}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
export { s as styles };
