import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import { N } from "../research/_components/N";
import { Table } from "../research/_components/parts";
import { publishedFiles } from "../research/_lib/numbers";
import { readDictionary } from "./dictionary";
import styles from "./data.module.css";

export const metadata: Metadata = {
  title: "Data",
  description: "Free downloads of the wastewater levels and the replay behind Low Days, with a data dictionary, checksums and credits.",
};

const DIR = path.join(process.cwd(), "public-data", "research");
const FIGURES: [string, string][] = [
  ["fig1-national-high-share.png", "Share of sites at High or Very High, week by week"],
  ["fig2-state-overlap.png", "Overlap with a High week, all 52 jurisdictions"],
  ["fig3-lag-correlation.png", "Wastewater against patients in hospital, by lag"],
  ["fig4-hospital-tie.png", "The longer-window hospital check, state by state"],
  ["fig5-coverage-gaps.png", "Who the wastewater map misses"],
];

function bytesOf(name: string): number { return fs.statSync(path.join(DIR, name)).size; }
function sizeText(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("en-US")} KB`;
}

export default function DataPage() {
  const dict = readDictionary();
  const files = [...publishedFiles].sort((a, b) => Number(/\.csv$/.test(b.name)) - Number(/\.csv$/.test(a.name)) || a.name.localeCompare(b.name));
  return (
    <div className="paper">
      <h1>Data</h1>
      <p>
        These files are free to download for non-commercial use, with credit. Weeks run Sunday to Saturday. Dates look
        like 2026-12-05. Snapshot of Dec 18 2026; the newest CDC week in it ends Dec 12 2026. The numbers on the{" "}
        <a href="/research">research page</a> and the <a href="/method">method page</a> come from{" "}
        <a href="/data/files/numbers.json">numbers.json</a>, which lists the source file for each one.
      </p>
      <section className={styles.start} aria-labelledby="start-here">
        <h2 id="start-here">Start here</h2>
        <ul>
          <li>Want to check a number from the research page? <a href="/data/files/numbers.json">numbers.json</a> lists every number and the file it came from.</li>
          <li>Weekly virus levels: <a href="/data/files/county_week.csv">county_week.csv</a> (by county) or <a href="/data/files/state_week.csv">state_week.csv</a> (by state).</li>
          <li>The replay of last winter: <a href="/data/files/overlap.csv">overlap.csv</a>. Other winters: <a href="/data/files/replication.csv">replication.csv</a>.</li>
          <li>Not sure what a column means? The data dictionary is at the bottom of this page.</li>
          <li>Files are free for non-commercial use. See the credits below before you reuse them.</li>
        </ul>
      </section>
      <h2>Files</h2>
      <div className={styles.files}>
      <Table label="Downloadable files with size and row count">
        <caption>Each file, its size on disk and its row count</caption>
        <thead>
          <tr><th scope="col">File</th><th scope="col">What it is</th><th scope="col">Size</th><th scope="col">Rows</th></tr>
        </thead>
        <tbody>
          {files.map((f) => {
            const bytes = bytesOf(f.name);
            return (
              <tr key={f.name}>
                <th scope="row"><a href={`/data/files/${f.name}`} download>{f.name}</a></th>
                <td>{f.description}</td>
                <td data-bytes={bytes}>{sizeText(bytes)}</td>
                <td data-rows={f.rows ?? undefined}>{f.rows === null ? "" : f.rows.toLocaleString("en-US")}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      </div>
      <p className="src">
        <a href="/data/files/CHECKSUMS.txt">CHECKSUMS.txt</a> holds a SHA-256 for every file. Check one with{" "}
        <code>shasum -a 256 -c CHECKSUMS.txt</code> in the folder you downloaded to. The main tables hold{" "}
        <N id="data.county.rows" /> county-weeks, <N id="data.state.rows" /> state-weeks and{" "}
        <N id="data.overlap.rows" /> replay rows.
      </p>

      <h2>Figures</h2>
      <ul className={styles.figs}>
        {FIGURES.map(([n, d]) => <li key={n}><a href={`/data/files/${n}`}>{n}</a> ({sizeText(bytesOf(n))}) — {d}</li>)}
      </ul>

      <h2>Credits and licenses</h2>
      <ul>
        <li>CDC National Wastewater Surveillance System (NWSS), data.cdc.gov datasets atcp-73re (levels), ymmh-divb, 45cq-cw4i and j9g8-acpt (site-to-county link). CDC marks these public domain (U.S. Government).</li>
        <li>CDC NHSN hospital data, dataset mpgq-jmmr (patients in hospital with each virus).</li>
        <li><b>WastewaterSCAN</b> runs some of the sites in the data. Their content is licensed CC BY-NC 4.0: give credit, and <b>do not use it commercially</b>. I did not split those rows out, so treat the whole pack as non-commercial. Their own page says anyone who uses their data for research is required to contact them. I have not done that yet, so please do not treat their sites as cleared for research use until I have.</li>
        <li>US Census Bureau: county names and population (Vintage 2024), and the 2020 ZIP-to-county relationship file. Public domain.</li>
      </ul>
      <p>
        Short credit line: “Data: CDC NWSS, WastewaterSCAN (CC BY-NC 4.0), US Census Bureau.” Full text:{" "}
        <a href="/data/files/LICENSE-AND-CREDITS.md">LICENSE-AND-CREDITS.md</a>. No patient data are in any file.
        Every schedule is made up.
      </p>

      <h2>Data dictionary</h2>
      <p className="src">The same text as <a href="/data/files/DATA-DICTIONARY.md">DATA-DICTIONARY.md</a>. Read it before you use a number: one site in a county means a noisy number.</p>
      <div data-dictionary>
        {dict.sections.map((s) => (
          <section key={s.heading} aria-labelledby={`dd-${s.heading.replace(/\W+/g, "-").slice(0, 40)}`}>
            <h3 id={`dd-${s.heading.replace(/\W+/g, "-").slice(0, 40)}`}>{s.heading}</h3>
            {s.intro.map((l, i) => <p key={i} className="src">{l}</p>)}
            {s.rows.length > 0 && (
              <Table label={`Columns of ${s.heading}`}>
                <thead><tr><th scope="col">Column</th><th scope="col">Meaning</th></tr></thead>
                <tbody>{s.rows.map(([c, m]) => <tr key={c}><th scope="row">{c}</th><td>{m}</td></tr>)}</tbody>
              </Table>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
