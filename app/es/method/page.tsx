import type { Metadata } from "next";
import { es } from "@/lib/i18n/es";
import { WVAL_CUTOFFS } from "@/lib/levels";
import { RULES } from "@/lib/rules";
import { esResearch } from "@/lib/i18n/es-research";
import { xEs } from "../_lib/strings";
import { Rich, NEs } from "../_components/Rich";
import { Covers, HeldOutTable, NotShown, WindowChart } from "../../research/_components/Rigor";
import { rigor } from "@/lib/i18n/rigor";
import { WithRange } from "../../research/_components/N";
import { Table } from "../../research/_components/parts";
import { num, stateOrder } from "../../research/_lib/numbers";
import { styles } from "../../research/_components/parts";
import { RULE_ES } from "../_lib/format";

export const metadata: Metadata = { title: "Cómo funciona" };

const m = esResearch.method;
const R = rigor.es;
const VIRUSES = [["FluA", "Gripe A"], ["COVID", "COVID"], ["RSV", "VSR"]] as const;

export default function MethodEs() {
  const withText = RULES.filter((r) => RULE_ES[r.id]);
  const withoutText = RULES.filter((r) => !RULE_ES[r.id]);
  const link = (r: (typeof RULES)[number]) => (r.source_url ? <a href={r.source_url} target="_blank" rel="noreferrer">{xEs.methodSource}</a> : <span className="src">({xEs.methodChoice})</span>);
  return (
    <div className="paper">
      <h1>{xEs.methodTitle}</h1>
      <p className="sub">{xEs.methodSub}</p>
      <h2>{xEs.method1}</h2>
      <p>{es["why-nadir"]}</p>
      <p>{es["why-nadir-wide"]}</p>
      <p>{es["why-varies"]} {es["plat-cis"]} {es["plat-carbo"]}</p>
      <h2>{xEs.method2}</h2>
      <p>{xEs.method2Text}</p>
      <div className="tw" tabIndex={0} role="region" aria-label={xEs.methodTableLabel}><table className="nums">
        <caption>{xEs.methodCaption}</caption>
        <thead><tr><th scope="col">{xEs.methodVirus}</th>{xEs.methodLevels.map((l) => <th key={l} scope="col">{l}</th>)}</tr></thead>
        <tbody>
          {Object.entries(WVAL_CUTOFFS).map(([p, c]) => (
            <tr key={p}><th scope="row">{p === "FluA" ? "Gripe A" : p === "RSV" ? "VSR" : p}</th>{(c as readonly number[]).map((n, i) => <td key={i}>{xEs.methodAbove} {n}</td>)}</tr>
          ))}
        </tbody>
      </table></div>
      <p>{es["virus-limit"]} {es["nosite"]}</p>
      <p>{xEs.methodWeekly}</p>
      <h2>{xEs.method3}</h2>
      <p>{xEs.method3Text}</p>
      <h2>{xEs.method4}</h2>
      <p>{xEs.method4Text(RULES.length)}</p>
      <ul>
        {withText.map((r) => <li key={r.id}>{RULE_ES[r.id]} {link(r)}</li>)}
      </ul>
      {withoutText.length ? (
        <>
          <p>{xEs.methodEnRules}</p>
          <ul>{withoutText.map((r) => <li key={r.id}><span lang="en">{r.text}</span> {link(r)}</li>)}</ul>
        </>
      ) : null}
      <h2 id="repaso">{m.backtestTitle}</h2>
      <p><Rich text={m.b1} /> <a href="/es/research">{esResearch.research.metaTitle}</a>.</p>
      <ul>
        <li><Rich text={m.b2} /></li>
        <li><Rich text={m.b3} /></li>
        <li><Rich text={m.b4} /></li>
      </ul>
      <Covers lang="es" of="headline" />
      <Covers lang="es" of="ceiling" />
      <NotShown lang="es" id="no-muestra" as="h3" />
      <h3 id="otros-dias">{R.sens.title}</h3>
      <p><Rich text={R.sens.intro} /></p>
      <WindowChart lang="es" />
      <p><Rich text={R.sens.read} /></p>
      <p>{R.sens.platinum}</p>
      <p><a className="tap" href="/es/research#otros-dias">{R.sens.full}</a></p>
      <h3 id="invierno-nuevo">{R.held.title}</h3>
      <p><Rich text={R.held.intro} /></p>
      <p>{R.held.cdc}</p>
      <HeldOutTable lang="es" />
      <p><Rich text={R.held.verdict} /></p>
      <p className={`src ${styles.covers}`} data-covers="held"><Rich text={R.held.cover} /></p>
      <h3>{m.weakTitle}</h3>
      <p><Rich text={m.w1} /></p>
      <Table label={esResearch.research.hTableLabel}>
        <caption>{esResearch.research.hCaption}</caption>
        <thead><tr><th scope="col">{xEs.methodVirus}</th>{[0, 1, 2].map((l) => <th scope="col" key={l}>{esResearch.research.hLag} {l}</th>)}</tr></thead>
        <tbody>
          {VIRUSES.map(([id, label]) => (
            <tr key={id}>
              <th scope="row">{label}</th>
              {[0, 1, 2].map((l) => <td key={l}><WithRange id={`lag.${id}.l${l}`} /></td>)}
            </tr>
          ))}
        </tbody>
      </Table>
      <Covers lang="es" of="lag" />
      <h3>{m.stateTitle}</h3>
      <p>{m.stateIntro}</p>
      <ul className={styles.bars} aria-label={m.stateLabel}>
        {stateOrder.map((st) => (
          <li key={st}>
            <span>{st}</span>
            <span className={styles.track} aria-hidden="true"><span className={styles.fill} style={{ width: `${num(`state.${st}`).value}%` }} /></span>
            <span className={styles.v}><NEs id={`state.${st}`} /></span>
          </li>
        ))}
      </ul>
      <h3>{m.missTitle}</h3>
      <p><Rich text={m.miss1} /></p>
      <Covers lang="es" of="standIn" />
      <p className="src">{esResearch.summaryOnly} <a href="/method#backtest" lang="en" hrefLang="en">{esResearch.fullTextMethod}</a></p>
      <p className="src">{xEs.reviewNote}</p>
      <h2>{xEs.methodWhatNot}</h2>
      <p>{es.foot}</p>
    </div>
  );
}
