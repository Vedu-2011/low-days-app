import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import { esResearch } from "@/lib/i18n/es-research";
import { xEs } from "../_lib/strings";
import { Rich } from "../_components/Rich";
import { Table, Note } from "../../research/_components/parts";
import { publishedFiles } from "../../research/_lib/numbers";

const t = esResearch.data;
export const metadata: Metadata = { title: t.metaTitle, description: t.metaDescription };

const DIR = path.join(process.cwd(), "public-data", "research");
const credits = [t.credit1, t.credit2, t.credit3, t.credit4] as const;

function bytesOf(name: string): number { return fs.statSync(path.join(DIR, name)).size; }
function sizeText(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} ${t.mb}` : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("en-US")} ${t.kb}`;
}

export default function DataEs() {
  const files = [...publishedFiles].sort((a, b) => Number(/\.csv$/.test(b.name)) - Number(/\.csv$/.test(a.name)) || a.name.localeCompare(b.name));
  return (
    <div className="paper">
      <h1>{t.title}</h1>
      <p>{t.intro}</p>
      <Note>
        <p>{esResearch.summaryOnly} <a href="/data" lang="en" hrefLang="en">{esResearch.fullTextData}</a></p>
      </Note>
      <p><Rich text={t.tablesLine} /></p>
      <p>{t.numbersLine} <a href="/data/files/numbers.json" download>numbers.json</a></p>

      <h2>{t.filesTitle}</h2>
      <Table label={t.filesLabel}>
        <caption>{t.filesCaption}</caption>
        <thead>
          <tr><th scope="col">{t.colFile}</th><th scope="col">{t.colWhat}</th><th scope="col">{t.colSize}</th><th scope="col">{t.colRows}</th></tr>
        </thead>
        <tbody>
          {files.map((f) => {
            const bytes = bytesOf(f.name);
            const es = t.files[f.name];
            return (
              <tr key={f.name}>
                <th scope="row"><a href={`/data/files/${f.name}`} download>{f.name}</a></th>
                <td>{es ?? <span lang="en">{f.description}</span>}</td>
                <td data-bytes={bytes}>{sizeText(bytes)}</td>
                <td data-rows={f.rows ?? undefined}>{f.rows === null ? "" : f.rows.toLocaleString("en-US")}</td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <p className="src">{t.checksums} <a href="/data/files/CHECKSUMS.txt" download>CHECKSUMS.txt</a></p>

      <h2>{t.figuresTitle}</h2>
      <ul>
        {t.figures.map(([n, d]) => <li key={n}><a href={`/data/files/${n}`}>{n}</a> ({sizeText(bytesOf(n))}) — {d}</li>)}
      </ul>
      <p className="src">{t.figuresNote}</p>

      <h2>{t.creditsTitle}</h2>
      <ul>{credits.map((c) => <li key={c}>{c}</li>)}</ul>
      <p>{t.creditLine} <a href="/data/files/LICENSE-AND-CREDITS.md">LICENSE-AND-CREDITS.md</a></p>

      <h2>{t.dictTitle}</h2>
      <p>{t.dictLine} <a href="/data/files/DATA-DICTIONARY.md" lang="en" hrefLang="en">DATA-DICTIONARY.md</a></p>
      <p className="src">{esResearch.notMedical}</p>
      <p className="src">{xEs.reviewNote}</p>
    </div>
  );
}
