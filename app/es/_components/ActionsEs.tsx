import { es } from "@/lib/i18n/es";
import { getRule } from "@/lib/rules";
import { ACTIONS } from "@/components/Actions";
import { xEs } from "../_lib/strings";

function splitFirst(s: string): [string, string] {
  const i = s.indexOf(". ");
  return i === -1 ? [s, ""] : [s.slice(0, i + 1), s.slice(i + 2)];
}

/** Same cards and same rule ids / source links as the English ActionCards, in Spanish. */
export function ActionCardsEs({ two = false }: { two?: boolean }) {
  return (
    <ul className={`acts ${two ? "two" : ""}`}>
      {ACTIONS.map(({ id, rule, Icon }) => {
        const [title, rest] = splitFirst(es[id]);
        const src = getRule(rule).source_url;
        return (
          <li className="act" key={id}>
            <span className="ai"><Icon className="ico" aria-hidden="true" /></span>
            <span><b>{title}</b>{rest ? <small>{rest}</small> : null}</span>
            {src ? <a href={src} target="_blank" rel="noreferrer" aria-label={xEs.whyLabel(title)}>{xEs.why}</a> : <span />}
          </li>
        );
      })}
    </ul>
  );
}
