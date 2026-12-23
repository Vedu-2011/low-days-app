import type { Metadata } from "next";
import { esResearch } from "@/lib/i18n/es-research";
import { xEs } from "../_lib/strings";
import { Rich, NEs } from "../_components/Rich";
import { Range, WithRange } from "../../research/_components/N";
import { Covers, HeldOutTable, NotShown, WindowTable } from "../../research/_components/Rigor";
import { rigor } from "@/lib/i18n/rigor";
import { Stat, Stats, Table, Note, styles } from "../../research/_components/parts";

const t = esResearch.research;
const R = rigor.es;
export const metadata: Metadata = { title: t.metaTitle, description: t.metaDescription };

const WINTERS = ["2023-24", "2024-25", "2025-26"] as const;
const VIRUSES = [["FluA", "Gripe A"], ["COVID", "COVID"], ["RSV", "VSR"]] as const;
const LAGS = [0, 1, 2, 3, 4] as const;
const limits = [t.l1, t.l2, t.l3, t.l4, t.lAgg, t.l5, t.lHosp, t.l6, t.l7] as const;
const method = [t.m1, t.m2, t.m3, t.m4] as const;

export default function ResearchEs() {
  return (
    <div className="paper">
      <h1>{t.title}</h1>
      <p className="sub">{t.sub}</p>
      <Note>
        <p>
          {esResearch.summaryOnly} <a href="/research" lang="en" hrefLang="en">{esResearch.fullTextResearch}</a>
        </p>
      </Note>

      <h2 id="pregunta">{t.qTitle}</h2>
      <p><Rich text={t.q1} /></p>
      <p><Rich text={t.q2} /></p>
      <p><Rich text={t.q3} /></p>

      <h2 id="respuesta">{t.aTitle}</h2>
      <Stats>
        <Stat big={<Rich text={t.a1Big} />}><Rich text={t.a1} /></Stat>
        <Stat big={<Rich text={t.a2Big} />}><Rich text={t.a2} /></Stat>
        <Stat big={<Rich text={t.a3Big} />}><Rich text={t.a3} /></Stat>
      </Stats>
      <Covers lang="es" of="headline" />
      <Covers lang="es" of="ceiling" />
      <p><Rich text={t.a4} /></p>
      <NotShown lang="es" id="no-muestra" />

      <h2 id="datos">{t.dTitle}</h2>
      <p><Rich text={t.d1} /></p>
      <p><Rich text={t.d2} /> <a href="/es/data">{t.dataLink}</a>.</p>
      <p><Rich text={t.d3} /></p>
      <p><Rich text={t.d4} /></p>
      <Covers lang="es" of="standIn" />

      <h2 id="metodo">{t.mTitle}</h2>
      {method.map((m) => <p key={m}><Rich text={m} /></p>)}

      <h2 id="otros-dias">{R.sens.title}</h2>
      <p><Rich text={R.sens.intro} /></p>
      <WindowTable lang="es" level="state" />
      <p><Rich text={R.sens.quirk} /></p>
      <WindowTable lang="es" level="county" />
      <p><Rich text={R.sens.read} /></p>
      <p>{R.sens.platinum}</p>
      <p className="src"><Rich text={R.sens.draws} /></p>

      <h2 id="invierno-nuevo">{R.held.title}</h2>
      <p><Rich text={R.held.intro} /></p>
      <p>{R.held.cdc}</p>
      <HeldOutTable lang="es" />
      <p><Rich text={R.held.verdict} /></p>
      <p className={`src ${styles.covers}`} data-covers="held"><Rich text={R.held.cover} /></p>

      <h2 id="inviernos">{t.vTitle}</h2>
      <p>{t.v1}</p>
      <Table label={t.vTableLabel}>
        <caption>{t.vCaption}</caption>
        <thead>
          <tr>
            <th scope="col">{t.vWinter}</th>
            <th scope="col">{t.vStates}</th>
            <th scope="col">{t.vCtStates}</th>
            <th scope="col">{t.vCounties}</th>
            <th scope="col">{t.vCountyRange}</th>
            <th scope="col">{t.vCtCounties}</th>
            <th scope="col">{t.vSaturdays}</th>
          </tr>
        </thead>
        <tbody>
          {WINTERS.map((w) => (
            <tr key={w}>
              <th scope="row">{w.replace("-", "–")}{w === "2025-26" ? ` ${t.vMain}` : ""}</th>
              <td><WithRange id={`rep.${w}.state`} /></td>
              <td><NEs id={`sens.default.${w}.state.sat.ct`} /></td>
              <td><NEs id={`rep.${w}.county`} /> (<NEs id={`rep.${w}.county.n`} />)</td>
              <td><Range id={`sens.default.${w}.county.sat`} /></td>
              <td><NEs id={`sens.default.${w}.county.sat.ct`} /></td>
              <td><NEs id={`rep.${w}.state.saturdays`} /></td>
            </tr>
          ))}
        </tbody>
      </Table>
      <p className="src">{t.vNote}</p>
      <Covers lang="es" of="replication" />

      <h2 id="hospitales">{t.hTitle}</h2>
      <p><Rich text={t.h1} /></p>
      <Table label={t.hTableLabel}>
        <caption>{t.hCaption}</caption>
        <thead>
          <tr>
            <th scope="col">{t.hVirus}</th>
            {LAGS.map((l) => <th scope="col" key={l}>{t.hLag} {l}</th>)}
          </tr>
        </thead>
        <tbody>
          {VIRUSES.map(([id, label]) => (
            <tr key={id}>
              <th scope="row">{label} (<NEs id={`lag.${id}.states`} />)</th>
              {LAGS.map((l) => <td key={l}><WithRange id={`lag.${id}.l${l}`} /></td>)}
            </tr>
          ))}
        </tbody>
      </Table>
      <Covers lang="es" of="lag" />

      <h2 id="limites">{t.lTitle}</h2>
      {limits.map((l) => <p key={l}><Rich text={l} /></p>)}

      <h2 id="expertos">{t.expertsTitle}</h2>
      <p>{t.experts} <a href="/research#experts" lang="en" hrefLang="en">{esResearch.fullTextResearch}</a></p>

      <h2 id="citar">{t.citeTitle}</h2>
      <p>{t.cite}</p>
      <p>{t.aiHelp}</p>
      <p className="src">{esResearch.notMedical}</p>
      <p className="src">{xEs.reviewNote}</p>
    </div>
  );
}

