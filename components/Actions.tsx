import { en } from "@/lib/i18n/en";
import { getRule } from "@/lib/rules";
import { ShieldCheck, Users, House, Syringe, Thermometer } from "./Icons";
import type { LucideIcon } from "lucide-react";

interface ActionDef { id: keyof typeof en; rule: string; Icon: LucideIcon }
// COPY GATE: every action card maps to a rules.json id with a cited source (test: tests/unit/copy-gate.test.ts).
export const ACTIONS: readonly ActionDef[] = [
  { id: "act-mask", rule: "act-mask", Icon: ShieldCheck },
  { id: "act-crowds", rule: "act-crowds-nci", Icon: Users },
  { id: "act-household", rule: "act-household-vax", Icon: House },
  { id: "act-own-vax", rule: "act-own-vax-timing", Icon: Syringe },
  { id: "act-fever", rule: "fever-call", Icon: Thermometer },
];

function splitFirst(s: string): [string, string] {
  const i = s.indexOf(". ");
  return i === -1 ? [s, ""] : [s.slice(0, i + 1), s.slice(i + 2)];
}

export function ActionCards({ two = false }: { two?: boolean }) {
  return (
    <ul className={`acts ${two ? "two" : ""}`}>
      {ACTIONS.map(({ id, rule, Icon }) => {
        const [title, rest] = splitFirst(en[id]);
        const src = getRule(rule).source_url;
        return (
          <li className="act" key={id}>
            <span className="ai"><Icon className="ico" aria-hidden="true" /></span>
            <span><b>{title}</b>{rest ? <small>{rest}</small> : null}</span>
            {src ? <a href={src} target="_blank" rel="noreferrer" aria-label={`Why: ${title} (opens the source page)`}>Why</a> : <span />}
          </li>
        );
      })}
    </ul>
  );
}
