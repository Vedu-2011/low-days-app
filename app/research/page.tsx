import type { Metadata } from "next";
import { Fragment } from "react";
import { N, Range, WithRange } from "./_components/N";
import { BarChart, Figure, Note, Stat, Stats, Table } from "./_components/parts";
import { Covers, HeldOutTable, NotShown, WindowTable } from "./_components/Rigor";
import { Rich } from "../es/_components/Rich";
import { rigor } from "@/lib/i18n/rigor";
import { gapOrder, gapPeopleOrder, regimens } from "./_lib/numbers";
import { stateName } from "./_lib/stateNames";
import { styles } from "./_components/parts";

export const metadata: Metadata = {
  title: "Research: how often low-count days meet a high-virus week",
  description:
    "A replay of winter 2025–26: how often the usual low-count days after chemo fell in a week of High or Very High wastewater virus levels. Numbers, intervals, replication and limits.",
};

const WINTERS = ["2023-24", "2024-25", "2025-26"] as const;
const WINTER_LABEL: Record<(typeof WINTERS)[number], string> = {
  "2023-24": "Winter 2023–24",
  "2024-25": "Winter 2024–25",
  "2025-26": "Winter 2025–26 (the main result)",
};
const SHOWN_REGIMENS = ["default", "folfox", "ac", "cisplatin-pemetrexed", "carboplatin-single"];
const VIRUSES = [
  { id: "FluA", label: "Flu A" },
  { id: "COVID", label: "COVID" },
  { id: "RSV", label: "RSV" },
] as const;

const R = rigor.en;

export default function Research() {
  const shown = regimens.filter((r) => SHOWN_REGIMENS.includes(r.id));
  return (
    <div className={`paper ${styles.wide}`}>
      <h1>When the usual low-count days meet a high-virus week</h1>
      <p className="sub">
        A replay of winter 2025–26 with public CDC data. Student work by Vedhanth Mellamputi, Irvington High School,
        Fremont, California. Not peer reviewed. Not medical advice. Data snapshot Dec 18 2026; the newest CDC week in
        it ends Dec 12 2026.
      </p>
      <ul className={styles.tocList} aria-label="Contents of this page">
        {[
          ["question", "Question"],
          ["answer", "Short answer"],
          ["not-shown", "What it doesn’t show"],
          ["data", "Data"],
          ["method", "Method"],
          ["validation", "Validation"],
          ["viruses", "One virus at a time"],
          ["windows", "Other low-count days"],
          ["held-out", "Older winters"],
          ["replication", "Replication"],
          ["hospital", "Hospital link"],
          ["coverage", "Who the map misses"],
          ["limits", "Limits"],
          ["open", "Open questions"],
          ["experts", "Experts"],
          ["cite", "Cite"],
        ].map(([id, label]) => (
          <li key={id}>
            <a href={`#${id}`}>{label}</a>
          </li>
        ))}
      </ul>

      <h2 id="question">Question</h2>
      <p>
        A low white-blood-cell count (neutropenia) after chemo often starts about <N id="m.window.lo" /> to{" "}
        <N id="m.window.hi" /> days after a dose. CDC says to call your doctor right away for a temperature of{" "}
        <N id="m.fever" />°F (38°C) or higher. Flu, COVID and RSV peak in winter. If a person had been on chemo last
        winter, how often would those usual low-count days have overlapped a week when CDC’s wastewater level for their
        area was High or Very High? And do wastewater levels and hospital numbers move together?
      </p>
      <p>
        Why look: cancer-related neutropenia or fever caused about <N id="tai.stays" /> US hospital stays in 2012,
        costing about <N id="tai.cost" />, and adults stayed <N id="tai.days" /> days on average (Tai et al., J Oncol
        Pract 2017, PMID 28437150; 2012 data).
      </p>

      <h2 id="answer">Short answer</h2>
      <Stats>
        <Stat big={<N id="head.state.unweighted" />}>
          of the start dates, in the average of <N id="head.state.n" /> states and territories, had the usual low-count
          days touch a High or Very High week (one infusion; 95% interval <Range id="head.state.unweighted" />).
        </Stat>
        <Stat big={<N id="head.county.unweighted" />}>
          in the average of <N id="head.county.n" /> counties that have a sewer site (95% interval{" "}
          <Range id="head.county.unweighted" />, resampling states).
        </Stat>
        <Stat big={<><N id="spread.min" /><span className={styles.to}> to </span><N id="spread.max" /></>}>
          is how far states differ. The middle state is <N id="spread.median" />.
        </Stat>
      </Stats>
      <Covers lang="en" of="headline" />
      <Covers lang="en" of="ceiling" />
      <p>
        This is a calendar overlap in data about areas. I never observed a patient, an infection or a hospital stay.
        “High” here means the area’s sewage had a lot of virus, not that anyone near you is sick.
      </p>
      <NotShown lang="en" id="not-shown" />

      <h2 id="data">Data</h2>
      <p>
        All data are public. Wastewater: CDC National Wastewater Surveillance System (NWSS) viral activity level by site,
        virus and week (data.cdc.gov dataset atcp-73re), <N id="val.siteweeks" /> site-weeks checked. Hospitals: CDC
        NHSN patients in hospital with each virus (mpgq-jmmr). Population: Census Vintage 2024. Some sites are run by
        WastewaterSCAN (CC BY-NC 4.0); this work is non-commercial and credits them.
      </p>
      <p>
        The tables I publish hold <N id="data.county.rows" /> county-weeks (<N id="data.counties" /> counties),{" "}
        <N id="data.state.rows" /> state-weeks (<N id="data.jurisdictions" /> jurisdictions) and{" "}
        <N id="data.overlap.rows" /> replay rows. Every column is explained on the <a href="/data">data page</a>, with
        downloads and checksums.
      </p>
      <p>
        Coverage is uneven, and I say so on purpose. <N id="cov.nosite.any" /> of people live in a county with no sewer
        site in the data. Among rural people that is <N id="cov.nosite.rural" />, and among urban people{" "}
        <N id="cov.nosite.urban" />, so a rural person is about <N id="cov.ratio" /> times as likely to have no site.
        I tested the state number as a stand-in by leaving out one county that does have a site and using its state
        instead: it gave the same level <N id="fb.state.same" /> of the time and missed <N id="fb.state.missed" /> of
        the High or Very High county weeks. Counties with no site are more rural than those with one, so the real
        error is probably worse.
      </p>
      <Covers lang="en" of="standIn" />

      <h2 id="method">Method</h2>
      <ul>
        <li>
          <b>Level.</b> I use CDC’s own category (Very Low to Very High). I call High and Very High “high”. I re-checked
          the category against CDC’s published cutoffs for every row: <N id="val.mismatches" /> mismatches in{" "}
          <N id="val.siteweeks" /> site-weeks.
        </li>
        <li>
          <b>State and county value.</b> The file has site rows only. The state value is the median of its sites that
          week, as CDC does. CDC publishes no county value; mine is the median of the sites serving that county. A
          county needs data in at least <N id="m.minweeks" /> of the <N id="m.saturdays" /> winter weeks.
        </li>
        <li>
          <b>Replay.</b> Made-up schedules start on each of <N id="m.saturdays" /> Saturdays (Nov 1 2025 to Feb 28
          2026) and repeat every <N id="m.q.a" /> or <N id="m.q.b" /> days. The window is days <N id="m.window.lo" /> to{" "}
          <N id="m.window.hi" /> after each dose. A start “hits” if the window touches a High or Very High week for any
          one of flu A, COVID or RSV. A week with no data counts as not high, so the numbers lean low. A course of{" "}
          <N id="m.cycles.a" /> or <N id="m.cycles.b" /> cycles hits if any one window hits, so that share rises with
          course length by construction. The one-infusion figure is the cleaner one.
        </li>
        <li>
          <b>Uncertainty.</b> 95% intervals come from <N id="m.boot.n" /> bootstrap resamples (seed{" "}
          <N id="m.boot.seed" />) of states, or of counties. They show spread between places in one winter, not change
          from winter to winter.
        </li>
        <li>
          <b>Hospital link.</b> For each state with enough patients, I correlate wastewater in week <i>w</i> with
          patients in hospital in week <i>w</i> plus a lag, and take the median across states (Spearman).
        </li>
      </ul>

      <h2 id="validation">Validation</h2>
      <Table label="Overlap with a High or Very High week, winter 2025–26, with 95% intervals">
        <caption>Share of start dates with a hit, winter 2025–26 (95% interval in brackets)</caption>
        <thead>
          <tr>
            <th scope="col">Level and weighting</th>
            <th scope="col">One infusion</th>
            <th scope="col">Course of <N id="m.cycles.a" />, every <N id="m.q.a" /> days</th>
            <th scope="col">Course of <N id="m.cycles.a" />, every <N id="m.q.b" /> days</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">States and territories, unweighted (<N id="head.state.n" />)</th>
            <td><WithRange id="head.state.unweighted" /></td>
            <td><WithRange id="cyc.2025-26.state.q14x4" /></td>
            <td><WithRange id="cyc.2025-26.state.q21x4" /></td>
          </tr>
          <tr>
            <th scope="row">States, weighted by people</th>
            <td><WithRange id="head.state.weighted" /></td>
            <td><WithRange id="head.course4.q14.state" /></td>
            <td><WithRange id="head.course4.q21.state" /></td>
          </tr>
          <tr>
            <th scope="row">Counties with a site, unweighted (<N id="head.county.n" />)</th>
            <td><WithRange id="head.county.unweighted" /></td>
            <td><WithRange id="cyc.2025-26.county.q14x4" /></td>
            <td><WithRange id="cyc.2025-26.county.q21x4" /></td>
          </tr>
          <tr>
            <th scope="row">Counties, weighted by people (<N id="head.county.weighted.n" />)</th>
            <td><WithRange id="head.county.weighted" /></td>
            <td><WithRange id="head.course4.q14.county" /></td>
            <td><WithRange id="head.course4.q21.county" /></td>
          </tr>
        </tbody>
      </Table>
      <p className="src">
        County intervals resample states, because counties in one state move together. Resampling counties instead gives
        a narrower range. I think the wider one is the honest one.
      </p>
      <Covers lang="en" of="validation" />

      <Figure
        file="fig1-national-high-share.png"
        w={1200}
        h={600}
        alt="Line chart over the winter of the share of sites with a High or Very High wastewater level, by week, for flu A, COVID and RSV."
      >
        Figure 1. The share of sites at High or Very High, week by week.
      </Figure>

      <Figure
        file="fig2-state-overlap.png"
        w={1200}
        h={1350}
        alt="Bar chart of every state and territory in the data, sorted by the share of start dates where the usual low-count days touched a High or Very High wastewater week. The bars run from zero in Arizona and South Carolina to the mid-nineties in Tennessee and Louisiana."
      >
        Figure 2. Every jurisdiction (<N id="data.jurisdictions" />), one infusion. The spread is wide: <N id="spread.min" /> in Arizona and South
        Carolina, <N id="spread.max" /> in Tennessee and Louisiana. Their state median never reached High, while single
        sites in them did. The average hides this.
      </Figure>

      <h2 id="viruses">One virus at a time</h2>
      <p>
        The headline counts a hit when any of the three viruses is High or Very High. That is a loose test. Here is the
        same replay for one virus at a time (one infusion, the usual low-count days, winter 2025–26). Counting a start
        date means asking: did the usual low-count days touch a High or Very High week of that virus?
      </p>
      <Table label="The same replay, one virus at a time">
        <caption>Share of start dates with a hit (95% interval in brackets)</caption>
        <thead>
          <tr>
            <th scope="col">Test</th>
            <th scope="col">States and territories</th>
            <th scope="col">Places with no hit at all</th>
            <th scope="col">Counties with a site</th>
            <th scope="col">Counties with no hit at all</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">COVID</th>
            <td><WithRange id="h3.state.COVID" /></td>
            <td><N id="h3.state.COVID.zero" /> of <N id="h3.state.COVID.units" /></td>
            <td><WithRange id="h3.county.COVID" /></td>
            <td><N id="h3.county.COVID.zero" /> of <N id="h3.county.COVID.units" /></td>
          </tr>
          <tr>
            <th scope="row">Flu A</th>
            <td><N id="head.virus.FluA" /> (I did not compute an interval for flu A)</td>
            <td>not counted</td>
            <td>not computed</td>
            <td>not counted</td>
          </tr>
          <tr>
            <th scope="row">RSV</th>
            <td><WithRange id="h3.state.RSV" /></td>
            <td><N id="h3.state.RSV.zero" /> of <N id="h3.state.RSV.units" /></td>
            <td><WithRange id="h3.county.RSV" /></td>
            <td><N id="h3.county.RSV.zero" /> of <N id="h3.county.RSV.units" /></td>
          </tr>
          <tr>
            <th scope="row">COVID or RSV</th>
            <td><WithRange id="h3.state.covrsv" /></td>
            <td><N id="h3.state.covrsv.zero" /> of <N id="h3.state.covrsv.units" /></td>
            <td><WithRange id="h3.county.covrsv" /></td>
            <td><N id="h3.county.covrsv.zero" /> of <N id="h3.county.covrsv.units" /></td>
          </tr>
          <tr>
            <th scope="row">Any of the three</th>
            <td><WithRange id="h3.state.any3" /></td>
            <td><N id="h3.state.any3.zero" /> of <N id="h3.state.any3.units" /></td>
            <td><WithRange id="h3.county.any3" /></td>
            <td><N id="h3.county.any3.zero" /> of <N id="h3.county.any3.units" /></td>
          </tr>
        </tbody>
      </Table>
      <BarChart
        label="Share of start dates with a hit, by virus, states and territories"
        groups={[
          {
            rows: [
              { label: "COVID", id: "h3.state.COVID", range: true },
              { label: "Flu A (no interval)", id: "head.virus.FluA" },
              { label: "RSV", id: "h3.state.RSV", range: true },
              { label: "COVID or RSV", id: "h3.state.covrsv", range: true },
              { label: "Any of the three", id: "h3.state.any3", range: true },
            ],
          },
        ]}
        caption="Chart A. One virus at a time, states and territories. The thin dark bar is the 95% interval. Any one virus is far less often High than “any of the three”."
      />
      <p className="src">
        The number of counties differs by row (see the “of” counts), because a county needs enough weeks of data for
        that virus.
      </p>
      <Covers lang="en" of="viruses" />
      <p>
        So one virus alone is a high week for a minority of start dates, and the headline mostly comes from adding the
        three together. The “no hit at all” columns count places where no start date had a hit for that test. They are
        common for a single virus and rare for “any of the three”.
      </p>
      <p>
        <b>RSV is odd, and I say so.</b> In the winter window, many RSV site readings are exactly <N id="rsv.floor.value" />, the
        lowest value I see in the data. It looks like a floor, though CDC does not say so. That is <N id="rsv.floor.n" /> of{" "}
        <N id="rsv.floor.all" /> RSV site-weeks, or <N id="rsv.floor.pct" />. In Montana (<N id="rsv.floor.MT" />), Oklahoma (<N id="rsv.floor.OK" />), Ohio (
        <N id="rsv.floor.OH" />), South Carolina (<N id="rsv.floor.SC" />) and Utah (<N id="rsv.floor.UT" />) it is
        more than four in five of the site-weeks. With a median of sites, a state can sit at that floor while one site has a real spike.
        Using “any site in the state” instead gives <N id="rsv.anysite" /> for RSV. I report the median because it is
        the stricter rule, so my RSV figure is probably too low, not too high.
      </p>
      <p>
        The cutoffs differ by virus. A reading above <N id="cut.COVID.high" /> is High for COVID, above{" "}
        <N id="cut.FluA.high" /> for flu A and above <N id="cut.RSV.high" /> for RSV. Very High is above{" "}
        <N id="cut.COVID.vhigh" />, <N id="cut.FluA.vhigh" /> and <N id="cut.RSV.vhigh" /> in the same order. So never compare the raw wastewater value of one virus with another’s. Only the
        levels, which CDC sets per virus, line up.
      </p>

      <h2 id="windows">{R.sens.title}</h2>
      <p><Rich text={R.sens.intro} /></p>
      <WindowTable lang="en" level="state" />
      <p><Rich text={R.sens.quirk} /></p>
      <WindowTable lang="en" level="county" />
      <p><Rich text={R.sens.read} /></p>
      <p>{R.sens.platinum}</p>
      <p className="src"><Rich text={R.sens.draws} /></p>

      <h2 id="held-out">{R.held.title}</h2>
      <p><Rich text={R.held.intro} /></p>
      <p>{R.held.cdc}</p>
      <HeldOutTable lang="en" />
      <p><Rich text={R.held.verdict} /></p>
      <p className={`src ${styles.covers}`} data-covers="held"><Rich text={R.held.cover} /></p>

      <h2 id="replication">Replication</h2>
      <p>
        I ran the same replay on the two winters before. The overlap was not stable from year to year: it was much
        lower in winter 2025–26 than in the two before. So the headline number describes one winter. It is not a
        yearly average.
      </p>
      <Table label="The same replay for three winters">
        <caption>One infusion, share of start dates with a hit (95% interval in brackets)</caption>
        <thead>
          <tr>
            <th scope="col">Winter</th>
            <th scope="col">States and territories</th>
            <th scope="col">Can’t tell, states</th>
            <th scope="col">Counties (how many)</th>
            <th scope="col">Counties, 95% interval</th>
            <th scope="col">Can’t tell, counties</th>
            <th scope="col">Start Saturdays</th>
          </tr>
        </thead>
        <tbody>
          {WINTERS.map((w) => (
            <tr key={w}>
              <th scope="row">{WINTER_LABEL[w]}</th>
              <td><WithRange id={`rep.${w}.state`} /></td>
              <td><N id={`sens.default.${w}.state.sat.ct`} /></td>
              <td><N id={`rep.${w}.county`} /> (<N id={`rep.${w}.county.n`} />)</td>
              <td><Range id={`sens.default.${w}.county.sat`} /></td>
              <td><N id={`sens.default.${w}.county.sat.ct`} /></td>
              <td><N id={`rep.${w}.state.saturdays`} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="src">
        The county interval resamples states. Resampling counties one by one gives a range that is too narrow, because
        counties in one state move together. The counties counted differ from winter to winter, because a county needs
        enough weeks of data.
      </p>
      <Covers lang="en" of="replication" />
      <BarChart
        label="Share of start dates with a hit, by winter"
        groups={[
          {
            title: "States and territories",
            rows: WINTERS.map((w) => ({ label: WINTER_LABEL[w], id: `rep.${w}.state`, range: true })),
          },
          {
            title: "Counties with a site",
            rows: WINTERS.map((w) => ({ label: WINTER_LABEL[w], id: `sens.default.${w}.county.sat`, range: true })),
          },
        ]}
        caption="Chart B. The same replay in three winters. The thin dark bar is the 95% interval, resampling states."
      />
      <p>
        <b>What held, and what did not.</b> The idea held: in every winter, the usual low-count days of one infusion
        touched a High or Very High week for a lot of start dates, between <N id="rep.range.lo" /> and{" "}
        <N id="rep.range.hi" /> of them. The size did not hold. By winter, the state figure moves by {" "}
        <N id="rep.spread.winters.lo" /> to <N id="rep.spread.winters.hi" /> percentage points, depending on the drug
        window. Between drug windows inside one winter it moves by at most <N id="rep.spread.windows.max" /> points.
        So the winter is a bigger source of doubt than the window I pick, and a bigger one than the sampling noise in
        the intervals above. The intervals do not cover that, because I have only three winters. I would not quote the
        headline as a rate for next winter.
      </p>
      <Table label="Four treatment cycles in a row, by winter">
        <caption>Share of start dates where a course of four cycles in a row touched a High or Very High week, cycles two or three weeks long</caption>
        <thead>
          <tr>
            <th scope="col">Winter</th>
            <th scope="col">States, two-week cycles</th>
            <th scope="col">States, three-week cycles</th>
            <th scope="col">Counties, two-week cycles</th>
            <th scope="col">Counties, three-week cycles</th>
          </tr>
        </thead>
        <tbody>
          {WINTERS.map((w) => (
            <tr key={w}>
              <th scope="row">{WINTER_LABEL[w]}</th>
              <td><WithRange id={`cyc.${w}.state.q14x4`} /></td>
              <td><WithRange id={`cyc.${w}.state.q21x4`} /></td>
              <td><WithRange id={`cyc.${w}.county.q14x4`} /></td>
              <td><WithRange id={`cyc.${w}.county.q21x4`} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="src">
        Over a course of four cycles, most start dates meet a high-virus week in every winter, even the quietest one.
        Brackets are 95% ranges, resampling states. Same places as the one-infusion table above. Can’t tell, from
        lowest to highest cell: <Range id="cyc.ct.state" /> of start dates for states, <Range id="cyc.ct.county" /> for
        counties. Those count as not a hit.
      </p>
      <p>
        Other drugs have other lowest-count days. This table moves the window to the day range on each drug’s label
        (state level, one infusion, same winters). It shows the question depends on the window, and it is why the app
        tells people to ask their care team.
      </p>
      <Table label="Overlap by drug window and winter, state level">
        <caption>Share of start dates with a hit, by window</caption>
        <thead>
          <tr>
            <th scope="col">Window used</th>
            <th scope="col">Days after dose</th>
            {WINTERS.map((w) => (
              <th scope="col" key={w}>{w.replace("-", "–")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.id}>
              <th scope="row" data-from-file>{r.label}</th>
              <td data-from-file>{r.window.replace("-", "–")}</td>
              {WINTERS.map((w) => (
                <td key={w}><N id={`reg.${r.id}.${w}`} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="src">
        Covers the same states as the one-infusion table above. Can’t tell, from lowest to highest cell:{" "}
        <Range id="reg.ct" /> of start dates, counted as not a hit. The windows come from drug labels as I recorded them in my notes. Check them against the label before relying
        on them. Other regimens are in <a href="/data/files/by_regimen.csv">by_regimen.csv</a>.
      </p>

      <h2 id="hospital">Wastewater and hospital numbers</h2>
      <p>
        Median Spearman correlation across states, one season. A lag of one week means wastewater in one week set against
        patients in hospital the week after.
      </p>
      <Table label="Wastewater against patients in hospital, by lag">
        <caption>Median correlation across states (95% interval in brackets)</caption>
        <thead>
          <tr>
            <th scope="col">Virus (states)</th>
            {[0, 1, 2, 3, 4].map((l) => (
              <th scope="col" key={l}>Lag {l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {VIRUSES.map((v) => (
            <tr key={v.id}>
              <th scope="row">{v.label} (<N id={`lag.${v.id}.states`} />)</th>
              {[0, 1, 2, 3, 4].map((l) => (
                <td key={l}><WithRange id={`lag.${v.id}.l${l}`} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
      <p>
        <Rich text={R.cover.lag} /> A one-week lag fits slightly better than none for flu A and COVID. For RSV, one and two weeks are a tie. In a
        longer-window check with hospital data, the median correlation sits between <N id="hosp.range.lo" /> and{" "}
        <N id="hosp.range.hi" /> and a lag of none to three weeks makes little difference. Every state I could test was positive, but some are weak: the weakest single state
        is <N id="hosp.weakest" />. So the two series move together everywhere I looked, and I cannot say one leads the
        other in any one place.
      </p>
      <Figure
        file="fig3-lag-correlation.png"
        w={900}
        h={600}
        alt="Line chart of the median correlation between wastewater level and patients in hospital for lags of zero to four weeks, one line each for flu A, COVID and RSV. Each line is highest at a lag of one week and falls after that."
      >
        Figure 3. Correlation by lag. The lines peak around a lag of one week and are close to flat from no lag to a lag of two weeks.
      </Figure>
      <Figure
        file="fig4-hospital-tie.png"
        w={1960}
        h={1008}
        alt="Charts of the correlation between wastewater and patients in hospital for each state, by virus, using the longer window of hospital data."
      >
        Figure 4. The longer-window hospital check, state by state.
      </Figure>
      <h3>The longer-window check, in numbers</h3>
      <p>
        This check uses CDC’s hospital report from October 2025 to December 2026. A state needs enough weeks that have
        both numbers. Where the report left a field empty (<N id="hosp.gaps" /> state-week-virus gaps), I skipped that
        week for that virus only. The table shows two views: the median across states, and the whole US as one series (the
        median of the states’ wastewater levels against the national hospital total, so the intervals are wider).
      </p>
      <Table label="Wastewater against patients in hospital, longer window, by lag">
        <caption>Correlation (95% interval in brackets). Whole US is one series of weeks, states are the median across states.</caption>
        <thead>
          <tr>
            <th scope="col">Virus</th>
            <th scope="col">Which</th>
            {[0, 1, 2, 3].map((l) => (
              <th scope="col" key={l}>Lag {l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {VIRUSES.map((v) => (
            <Fragment key={v.id}>
              <tr>
                <th scope="row" rowSpan={2}>{v.label}</th>
                <td>Median state (<N id={`hosp.${v.id}.states`} />)</td>
                {[0, 1, 2, 3].map((l) => (
                  <td key={l}><WithRange id={`hosp.${v.id}.l${l}`} /></td>
                ))}
              </tr>
              <tr>
                <td>Whole US (<N id={`hosp.${v.id}.l3.us.weeks`} /> to <N id={`hosp.${v.id}.l0.us.weeks`} /> weeks)</td>
                {[0, 1, 2, 3].map((l) => (
                  <td key={l}><WithRange id={`hosp.${v.id}.l${l}.us`} /></td>
                ))}
              </tr>
            </Fragment>
          ))}
        </tbody>
      </Table>
      <BarChart
        max={1}
        label="Correlation of wastewater with patients in hospital, no lag, longer window"
        groups={[
          {
            title: "Median across states",
            rows: VIRUSES.map((v) => ({ label: v.label, id: `hosp.${v.id}.l0`, range: true })),
          },
          {
            title: "Whole US as one series",
            rows: VIRUSES.map((v) => ({ label: v.label, id: `hosp.${v.id}.l0.us`, range: true })),
          },
        ]}
        caption="Chart C. How closely wastewater and patients in hospital move together, with no lag. A full bar would be a perfect match. The thin dark bar is the 95% interval."
      />
      <p>
        In this window the median correlation in a state sits between <N id="hosp.range.lo" /> and{" "}
        <N id="hosp.range.hi" /> for every virus and lag. The correlation is above zero in <N id="hosp.positive" /> of
        the states I could test, and the whole-US series is higher still. States differ a lot: for example, with no lag, COVID runs
        from <N id="hosp.COVID.stateRange.lo" /> to <N id="hosp.COVID.stateRange.hi" /> across states, and RSV from{" "}
        <N id="hosp.RSV.stateRange.lo" /> to <N id="hosp.RSV.stateRange.hi" />.
      </p>
      <Note>
        <p>
          <b>What this does not show.</b>
        </p>
        <ul>
          <li>
            It is about areas and weeks, not people. A state going up with its hospital numbers says nothing about one
            patient.
          </li>
          <li>
            The hospital number is patients in beds in that week, a census, and not new admissions. A long stay counts
            again every week.
          </li>
          <li>
            The weeks cover little more than a year, so about one winter. Respiratory viruses and hospital beds both rise
            in winter, so some of this match is just the season. I did not run a season-free test (week-to-week change) on this window, so I make
            no claim that wastewater comes first, and none that it causes anything.
          </li>
          <li>
            RSV sits at the floor of the scale for much of the year in some states (see above), which makes its
            correlation harder to read.
          </li>
          <li>
            The intervals for single states are a little too confident, because the weeks in one state are not
            independent of each other. Read them as a rough guide.
          </li>
        </ul>
      </Note>

      <h2 id="coverage">Who the map misses</h2>
      <p>
        <N id="cov.nosite.any" /> of people live in a county that has had no sewer site at any time since October 2025.
        Counting only sites that reported in the last three weeks, it is <N id="cov.nosite.recent" />. Figure 5 below shows the share of
        people with no site in their county by state. These ten states have the biggest share, and these five have the
        most people with no site.
      </p>
      <BarChart
        label="Share of people in a county with no wastewater site, ten biggest states"
        groups={[
          {
            title: "Share of people with no site in their county",
            rows: gapOrder.map((st) => ({ label: stateName(st), id: `gap.share.${st}` })),
          },
        ]}
        caption="Chart D. Ten states with the biggest share of people in a county with no site. North Dakota has no site in my data at all, so the app says “can’t tell” there."
      />
      <Figure
        file="fig5-coverage-gaps.png"
        w={1800}
        h={750}
        alt="Charts of where wastewater sites do not reach: the share of people in counties with no site, split into urban and rural, and by state."
      >
        Figure 5. Who the wastewater map misses. Rural counties have no site far more often than urban ones.
      </Figure>
      <p>
        By number of people, the most are in {gapPeopleOrder.map((st, i) => (
          <span key={st}>
            {i > 0 && (i === gapPeopleOrder.length - 1 ? ", and " : ", ")}
            {stateName(st)} (<N id={`gap.people.${st}`} />)
          </span>
        ))}.
      </p>
      <p>
        When a county has no site, the app could use its state’s level. I tested that stand-in on weeks where both
        existed. It is the right level about <N id="fb.state.same" /> of the time, but it misses{" "}
        <N id="fb.state.missed" /> of the weeks when the county itself was High or Very High. A national stand-in is
        far worse (<N id="fb.nation.missed" /> missed). So a state level must never be shown as “your area is low”.
      </p>
      <Table label="How well the state level stands in for a county">
        <caption>Same level as the county, and High or Very High weeks it missed</caption>
        <thead>
          <tr>
            <th scope="col">Group</th>
            <th scope="col">Same level</th>
            <th scope="col">High weeks missed</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["COVID", "fb.state.COVID"],
            ["Flu A", "fb.state.FluA"],
            ["RSV", "fb.state.RSV"],
            ["Mostly rural counties", "fb.state.rural"],
            ["Mostly urban counties", "fb.state.urban"],
          ].map(([label, id]) => (
            <tr key={id}>
              <th scope="row">{label}</th>
              <td><N id={`${id}.same`} /></td>
              <td><N id={`${id}.missed`} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="src">
        <Rich text={R.cover.standIn} />
      </p>
      <p className="src">
        The state level misses somewhat more high weeks in rural counties than in urban ones, and rural people are also
        the ones more likely to have no site at all. So the places the stand-in serves worst are probably the places
        that need it most.
      </p>

      <h2 id="limits">Limits</h2>
      <ol>
        <li>
          <b>Areas, not people.</b> I never observed a patient, an infection or a hospital stay. A “hit” is a calendar
          overlap. Reading it as one person’s risk would be an ecological fallacy.
        </li>
        <li>
          <b>Weekly changes correlate weakly.</b> The levels move together (above), but week-to-week changes do much
          less: flu A <Range id="change.flu" />, COVID <Range id="change.covid" />, RSV <Range id="change.rsv" />{" "}
          (Spearman, no lag up to two weeks). That is moderate for flu A and weak for COVID and RSV. Differencing noisy
          series lowers correlations, so this is a harsh test, not proof of no link. The levels share one national wave
          and are strongly autocorrelated, so they do not show that wastewater leads hospital numbers anywhere. I ran
          this check and the outlook test below on my earlier Dec 11 data and did not re-run them on the Dec 18
          snapshot.
        </li>
        <li>
          <b>A 2-week outlook did not beat “same as now”.</b> Before running it, I fixed a simple rule: use data up to
          week <i>t</i> and say what the next one or two weeks will be, by repeating the latest level or by drawing a
          straight line through the last two readings. In all <N id="outlook.comparisons" /> comparisons (three
          viruses, three levels, one or two weeks) the straight-line rule was worse than repeating the latest level
          on the exact category. In <N id="outlook.clearlyWorse" /> the interval was entirely below zero; the other{" "}
          <N id="outlook.stateLevel" /> are state level with only <N id="outlook.stateUnits" /> units. Of site readings
          that were High or Very High one week, only <N id="outlook.stay.lo" /> to <N id="outlook.stay.hi" /> stayed
          there the week after. So the app shows weekly levels and nothing else. It makes no forecast.
        </li>
        <li>
          <b>One winter, re-scored history.</b> CDC re-scores all history each August. Replication above shows the
          answer changes from winter to winter.
        </li>
        <li>
          <b>Aggregation choices move the answer a lot.</b> Taking the median of sites gives the conservative number I
          report. Taking “any site in the state” instead gives a far higher one. I treat the median as conservative, not
          as a formal bound.
        </li>
        <li>
          <b>Coverage.</b> <N id="cov.nosite.any" /> of people have no site in their county, and the state stand-in
          missed more than half of the High weeks when I tested it (above), probably more in the places that really
          have no site. A county value may rest on one or two sites. Sites mix lab methods and I did not adjust for
          that. Missing weeks count as not high.
        </li>
        <li>
          <b>Hospital measure.</b> It counts patients in hospital, not new admissions.
        </li>
        <li>
          <b>Nadir window.</b> The usual range is a rule of thumb. It fits some drugs poorly (table above). Your drugs can
          move your low days: ask your care team.
        </li>
        <li>
          <b>Sampling.</b> Wastewater is sampled once or twice a week, so there are no daily numbers.
        </li>
      </ol>

      <h2 id="open">Open questions</h2>
      <p>Each needs data or skill I do not have. I would like a clinical or public-health partner to tell me which are worth asking.</p>
      <ol>
        <li>Do infections in people on chemo rise in high-wastewater weeks? This needs a clinic’s de-identified dates, under ethics review.</li>
        <li>Does the lead hold in one place? Does the week a county first reaches High come before its respiratory emergency visits rise?</li>
        <li>How should a week with no sample, or one with no virus detected, be scored? I count it as not high. Other choices could change the answer.</li>
        <li>Can levels from different lab methods be compared inside one county median?</li>
        <li>Does a calendar that lines up a person’s own dates with local wastewater change what they do or understand? That needs a small usability study.</li>
        <li>How reliable is one “cold days” window for oxaliplatin? It comes from one trial and needs patient diaries.</li>
        <li>How stable is the overlap across more winters, with intervals that respect autocorrelation?</li>
      </ol>

      <h2 id="experts">What experts told me, and what I changed</h2>
      <Note>
        <p>
          I name a person only where I have their written permission on file. Everyone else is described by their job.
          Nobody here has endorsed this work.
        </p>
      </Note>
      <ul>
        <li>
          <b>Prof. Rochelle Holm, University of Louisville Envirome Institute</b>, told me (my paraphrase) that in her
          own school-attendance work the best model for flu A had a lead of two weeks. She gave written permission to be
          named for that point. It is a finding about school attendance. It is not support for a forecast of wastewater
          or of infections. <b>What I changed:</b> I tested a 2-week outlook on wastewater myself. It did not beat “same
          as now” (see limits), and I told her so. The app shows weekly levels only.
        </li>
        <li>
          A <b>university wastewater researcher</b> said that sewer samples are taken once or twice a week, so daily
          numbers are not possible. <b>What I changed:</b> the app shows weekly levels and nothing daily.
        </li>
        <li>
          A <b>university researcher who studies health data</b> said to show only what a person can act on, and to
          design from the decision, not from the data I happen to have. <b>What I changed:</b> patients and families are
          the main audience, and every low-count and extra-care day comes with things to do.
        </li>
        <li>
          An <b>infectious-disease and virology doctor</b> said that putting chemo off because of virus season is not an
          option; the main message is personal protection, for the patient and the people around them.{" "}
          <b>What I changed:</b> extra-care days show those actions, and the app never suggests delaying treatment. I am
          waiting for this person to approve how I describe it, so I use only their job.
        </li>
        <li>
          An <b>infectious-disease doctor at a US hospital</b> said patients are not usually told wastewater results, and
          suggested a short, plain message. <b>What I changed:</b> nothing yet. Their suggested wording is saved but
          turned off in the app until I have permission to use it.
        </li>
      </ul>

      <h2 id="cite">How to cite</h2>
      <p>
        Mellamputi V. <i>Low Days: how often do the usual low-count days after chemotherapy fall in a week of high
        wastewater virus levels? A replay of winter 2025–26.</i> Student research, CodeTheCure Winter Hackathon, Dec 18
        2026. Not peer reviewed. Data: CDC NWSS (atcp-73re) and NHSN (mpgq-jmmr), WastewaterSCAN (CC BY-NC 4.0), U.S.
        Census Bureau. Files and checksums: <a href="/data">the data page</a>.
      </p>
      <p>
        Every number on this page comes from one file, <a href="/data/files/numbers.json">numbers.json</a>, with the
        source file and place for each one. The code that builds it is in <code>scripts/build-numbers.mjs</code>, and
        the code for the other low-count days, the held-out winter and the can’t-tell shares is in{" "}
        <code>scripts/sensitivity.py</code>.
      </p>
      <p>
        AI help: Claude (Anthropic) helped write code and drafts. I choose the questions and I am responsible for the
        claims. No patient data were used; every schedule is made up.
      </p>

      <h2 id="contact">Contact</h2>
      <p>
        Questions, corrections and ideas for a real study are welcome. Use the contact on the Devpost page for this
        project, and say which number you are asking about.
      </p>
    </div>
  );
}
