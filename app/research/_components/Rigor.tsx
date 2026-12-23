import { WINDOW_IDS, rigor, type RigorText, type WindowId } from "@/lib/i18n/rigor";
import { Rich } from "../../es/_components/Rich";
import { num } from "../_lib/numbers";
import { N, WithRange } from "./N";
import { BarChart, Table, styles } from "./parts";

export type Lang = keyof typeof rigor;
type Level = "state" | "county";
const LEVELS: readonly Level[] = ["state", "county"];
const place = (t: RigorText, l: Level) => (l === "state" ? t.states : t.counties);

/** "days 7 to 12", or "day 21" when the range is one day long. */
function Days({ t, id }: { t: RigorText; id: WindowId }) {
  const one = num(`win.${id}.lo`).value === num(`win.${id}.hi`).value;
  return one ? <>{t.day} <N id={`win.${id}.lo`} /></> : <>{t.days} <N id={`win.${id}.lo`} /> {t.to} <N id={`win.${id}.hi`} /></>;
}

/** What the replay cannot tell anyone. Plain words, near the headline, on every page that prints the headline. */
export function NotShown({ lang, id, as: H = "h2" }: { lang: Lang; id: string; as?: "h2" | "h3" }) {
  const t = rigor[lang].not;
  return (
    <section className={styles.notShown} aria-labelledby={id}>
      <H id={id}>{t.title}</H>
      <ul>{t.items.map((i) => <li key={i.b}><b>{i.b}</b> <Rich text={i.t} /></li>)}</ul>
    </section>
  );
}

/** One line that says who a number covers and how often I can't tell. Goes right next to the number. */
export function Covers({ lang, of }: { lang: Lang; of: keyof RigorText["cover"] }) {
  return <p className={`src ${styles.covers}`} data-covers={of}><Rich text={rigor[lang].cover[of]} /></p>;
}

/** The same replay with seven ranges of low-count days, for Saturday and weekday doses. */
export function WindowTable({ lang, level }: { lang: Lang; level: Level }) {
  const t = rigor[lang];
  return (
    <Table label={`${t.sens.title} ${place(t, level)}`}>
      <caption>{place(t, level)}. {t.sens.caption}</caption>
      <thead>
        <tr>
          <th scope="col">{t.sens.colWindow}</th>
          <th scope="col">{t.sens.colSat}</th>
          <th scope="col">{t.sens.colSatCt}</th>
          <th scope="col">{t.sens.colWk}</th>
          <th scope="col">{t.sens.colWkCt}</th>
        </tr>
      </thead>
      <tbody>
        {WINDOW_IDS.map((w) => {
          const id = `sens.${w}.2025-26.${level}`;
          return (
            <tr key={w}>
              <th scope="row">{t.windows[w]}: <Days t={t} id={w} /></th>
              <td><WithRange id={`${id}.sat`} /></td>
              <td><N id={`${id}.sat.ct`} /></td>
              <td><WithRange id={`${id}.wk`} /></td>
              <td><N id={`${id}.wk.ct`} /></td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}

/** The short version for /method: states, weekday doses. */
export function WindowChart({ lang }: { lang: Lang }) {
  const t = rigor[lang];
  return (
    <BarChart
      label={t.sens.chartLabel}
      groups={[{ rows: WINDOW_IDS.map((w) => ({ label: <>{t.windows[w]}: <Days t={t} id={w} /></>, id: `sens.${w}.2025-26.state.wk`, range: true })) }]}
      caption={<Rich text={t.sens.chartCaption} />}
    />
  );
}

/** Two older winters next to the winter the rule was written on. Every cell in a row is for the same places. */
const OLDER = ["2024-25", "2023-24"] as const;
export function HeldOutTable({ lang }: { lang: Lang }) {
  const t = rigor[lang];
  return (
    <Table label={t.held.label}>
      <caption><Rich text={t.held.caption} /></caption>
      <thead>
        <tr>
          {[t.held.colPlaces, t.held.colOld, t.held.colOldCt, t.held.colNew, t.held.colNewCt, t.held.colDiff].map((h) => <th scope="col" key={h}>{h}</th>)}
        </tr>
      </thead>
      <tbody>
        {LEVELS.flatMap((l) => OLDER.map((w) => {
          const id = `held.${w}.${l}`;
          return (
            <tr key={id}>
              <th scope="row">{w.replace("-", "–")}, {place(t, l).toLowerCase()} (<N id={`${id}.n`} /> {t.held.both})</th>
              <td><WithRange id={`${id}.old`} /></td>
              <td><N id={`${id}.old.ct`} /></td>
              <td><WithRange id={`${id}.new`} /></td>
              <td><N id={`${id}.new.ct`} /></td>
              <td><WithRange id={`${id}.diff`} /> {t.held.points}</td>
            </tr>
          );
        }))}
      </tbody>
    </Table>
  );
}
