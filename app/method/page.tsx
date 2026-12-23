import type { Metadata } from "next";
import { en } from "@/lib/i18n/en";
import { WVAL_CUTOFFS } from "@/lib/levels";
import { RULES } from "@/lib/rules";
import { N, Range, WithRange } from "../research/_components/N";
import { BarChart, Table, styles } from "../research/_components/parts";
import { Covers, HeldOutTable, NotShown, WindowChart } from "../research/_components/Rigor";
import { Rich } from "../es/_components/Rich";
import { rigor } from "@/lib/i18n/rigor";
import { gapOrder, num, stateOrder } from "../research/_lib/numbers";
import { stateName } from "../research/_lib/stateNames";

export const metadata: Metadata = {
  title: "How it works",
  description: "How Low Days lines up your low days with weekly virus levels, and how it did when I replayed last winter.",
};

const VIRUSES = [["FluA", "Flu A"], ["COVID", "COVID"], ["RSV", "RSV"]] as const;
const WINTERS = [["2023-24", "Winter 2023–24"], ["2024-25", "Winter 2024–25"], ["2025-26", "Winter 2025–26"]] as const;

const R = rigor.en;

export default function Method() {
  return (
    <div className="paper">
      <h1>How it works</h1>
      <p className="sub">Low Days is not medical advice. It can’t tell what is happening in your body.</p>
      <h2>1. Your low days</h2>
      <p>{en["why-nadir"]}</p>
      <p>{en["why-nadir-wide"]}</p>
      <p>{en["why-varies"]} {en["plat-cis"]} {en["plat-carbo"]}</p>
      <h2>2. Virus near you</h2>
      <p>We use the CDC’s sewer water (wastewater) numbers for flu A, COVID and RSV. We turn them into five levels with the CDC’s own cutoffs. A number equal to a cutoff stays in the lower level.</p>
      <div className="tw" tabIndex={0} role="region" aria-label="CDC cutoffs table"><table className="nums">
        <caption>CDC cutoffs: the level goes up when the number is above the cutoff</caption>
        <thead><tr><th scope="col">Virus</th><th scope="col">Low</th><th scope="col">Moderate</th><th scope="col">High</th><th scope="col">Very high</th></tr></thead>
        <tbody>
          {Object.entries(WVAL_CUTOFFS).map(([p, c]) => (
            <tr key={p}><th scope="row">{p}</th>{(c as readonly number[]).map((n, i) => <td key={i}>above {n}</td>)}</tr>
          ))}
        </tbody>
      </table></div>
      <p>{en["virus-limit"]} {en["nosite"]}</p>
      <p>We use weekly readings only. We do not guess the future. If the newest reading is <N id="fresh.old.lo" /> to <N id="fresh.old.hi" /> days old we say “a little old”. If it is older than <N id="fresh.old.hi" /> days we say “can’t tell”.</p>
      <h2>3. Extra care days</h2>
      <p>A day is marked “extra care” only when your counts are usually low <em>and</em> flu, COVID or RSV is High or Very High near you, with a reading that is not too old. CDC readings come after a week ends, so days ahead usually have none yet. Those days still show as low-count days, with the newest High reading by its date. Then we show things you can do. We never suggest putting off or skipping chemo.</p>
      <h2>4. Every line has a source</h2>
      <p>The app has {RULES.length} written rules. Each one has a source link, or says it is a choice made for this app.</p>
      <ul>
        {RULES.map((r) => <li key={r.id}>{r.text}{" "}{r.source_url ? <a href={r.source_url} target="_blank" rel="noreferrer">Source</a> : <span className="src">(A choice made for this app, to keep your plan simple and private.)</span>}</li>)}
      </ul>
      <h2 id="backtest">5. Replaying last winter</h2>
      <p>
        I tested the idea on the past. I made up chemo schedules, started them on each of <N id="m.saturdays" /> Saturdays
        in winter 2025–26, and asked whether days <N id="m.window.lo" /> to <N id="m.window.hi" /> after a dose touched a
        High or Very High week for any of the three viruses. The full write-up is on the <a href="/research">research page</a>.
      </p>
      <ul>
        <li>In the average of <N id="head.state.n" /> states and territories: <WithRange id="head.state.unweighted" /> of start dates (95% interval).</li>
        <li>In the average of <N id="head.county.n" /> counties with a sewer site: <WithRange id="head.county.unweighted" />.</li>
        <li>Places differ a lot, from <N id="spread.min" /> to <N id="spread.max" />. The list below shows every one.</li>
      </ul>
      <Covers lang="en" of="headline" />
      <Covers lang="en" of="ceiling" />
      <NotShown lang="en" id="not-shown" as="h3" />
      <h3 id="windows">{R.sens.title}</h3>
      <p><Rich text={R.sens.intro} /></p>
      <WindowChart lang="en" />
      <p><Rich text={R.sens.read} /></p>
      <p>{R.sens.platinum}</p>
      <p><a className="tap" href="/research#windows">{R.sens.full}</a></p>
      <h3 id="held-out">{R.held.title}</h3>
      <p><Rich text={R.held.intro} /></p>
      <p>{R.held.cdc}</p>
      <HeldOutTable lang="en" />
      <p><Rich text={R.held.verdict} /></p>
      <p className={`src ${styles.covers}`} data-covers="held"><Rich text={R.held.cover} /></p>
      <h3>One virus at a time</h3>
      <p>
        That test counts any of the three viruses, so it is a loose one. Counting one virus alone gives smaller numbers. RSV
        needs a warning: in the winter window <N id="rsv.floor.pct" /> of RSV site-readings sit at the lowest value in the data,
        so a state median can hide a real spike at one site. My RSV figure is probably too low.
      </p>
      <BarChart
        label="Share of start dates with a hit, by virus, in the average state"
        groups={[{
          rows: [
            { label: "COVID", id: "h3.state.COVID", range: true },
            { label: "Flu A (no interval)", id: "head.virus.FluA" },
            { label: "RSV", id: "h3.state.RSV", range: true },
            { label: "Any of the three", id: "h3.state.any3", range: true },
          ],
        }]}
        caption="One virus at a time. The thin dark bar is the 95% interval."
      />
      <Covers lang="en" of="viruses" />
      <h3>Three winters</h3>
      <p>
        I ran the same replay on the two winters before. It came out between <N id="rep.range.lo" /> and{" "}
        <N id="rep.range.hi" /> in the average state, so the size changes a lot from winter to winter. The number above describes one
        winter. It is not a yearly rate.
      </p>
      <BarChart
        label="Share of start dates with a hit, by winter, in the average state"
        groups={[{ rows: WINTERS.map(([w, label]) => ({ label, id: `rep.${w}.state`, range: true })) }]}
        caption="The same replay in three winters. The thin dark bar is the 95% interval."
      />
      <h3>The honest weak result</h3>
      <p>
        Weekly levels and hospital numbers move together, but only roughly. Across states, the median correlation with
        patients in hospital is highest at a one-week lag, and it is not a sharp lead:
      </p>
      <Table label="Wastewater against patients in hospital, lags 0 to 2">
        <caption>Median correlation across states (95% interval in brackets)</caption>
        <thead><tr><th scope="col">Virus</th><th scope="col">Lag 0</th><th scope="col">Lag 1</th><th scope="col">Lag 2</th></tr></thead>
        <tbody>
          {VIRUSES.map(([id, label]) => (
            <tr key={id}>
              <th scope="row">{label}</th>
              {[0, 1, 2].map((l) => <td key={l}><WithRange id={`lag.${id}.l${l}`} /></td>)}
            </tr>
          ))}
        </tbody>
      </Table>
      <Covers lang="en" of="lag" />
      <p>
        Week-to-week <em>changes</em> correlate far less (moderate for flu A, weak for COVID and RSV): flu A <Range id="change.flu" />, COVID <Range id="change.covid" />,
        RSV <Range id="change.rsv" />. A simple outlook one or two weeks ahead did not beat “same as now” in any of the{" "}
        <N id="outlook.comparisons" /> comparisons I ran. So Low Days shows this week’s level and does not make a forecast.
      </p>
      <p>
        In a longer check against the CDC hospital report, the median state correlation was between <N id="hosp.range.lo" />{" "}
        and <N id="hosp.range.hi" />. Read it with care: it is about areas, not people. It counts patients in beds, not new
        admissions. Winter lifts both numbers, so part of the match is the season. I can’t tell from it which one comes first.
      </p>
      <BarChart
        max={1}
        label="Correlation of wastewater with patients in hospital, no lag, median state"
        groups={[{ rows: VIRUSES.map(([id, label]) => ({ label, id: `hosp.${id}.l0`, range: true })) }]}
        caption="How closely wastewater and patients in hospital move together in the median state, with no lag. A full bar would be a perfect match."
      />
      <Covers lang="en" of="hosp" />
      <h3>State by state</h3>
      <p>Share of start dates where the usual low days touched a High or Very High week (any of the three viruses, one dose).</p>
      <ul className={styles.bars} aria-label="Overlap by state, highest first">
        {stateOrder.map((st) => (
          <li key={st}>
            <span>{st}</span>
            <span className={styles.track} aria-hidden="true"><span className={styles.fill} style={{ width: `${num(`state.${st}`).value}%` }} /></span>
            <span className={styles.v}><N id={`state.${st}`} /></span>
          </li>
        ))}
      </ul>
      <h3>Who the map misses</h3>
      <p>
        <N id="cov.nosite.any" /> of people live in a county with no sewer site in the data: <N id="cov.nosite.rural" /> of
        rural people and <N id="cov.nosite.urban" /> of urban people. When a county has no site, the app shows your state and says so. That is a weak stand-in. When I tested it on
        counties that do have a site, the state number had the same level <N id="fb.state.same" /> of the time and missed{" "}
        <N id="fb.state.missed" /> of the High weeks, and counties with no site are more rural, so it is probably worse
        there.
      </p>
      <Covers lang="en" of="standIn" />
      <BarChart
        label="Share of people in a county with no wastewater site, ten biggest states"
        groups={[{ rows: gapOrder.map((st) => ({ label: stateName(st), id: `gap.share.${st}` })) }]}
        caption="The ten states where the biggest share of people live in a county with no site. In North Dakota the app says “can’t tell”."
      />
      <h2>What we don’t do</h2>
      <p>{en["foot"]}</p>
    </div>
  );
}
