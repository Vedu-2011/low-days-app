import { en } from "@/lib/i18n/en";
import { Thermometer } from "./Icons";
import { CallButton } from "./CallButton";
import { AlwaysLine } from "./AlwaysLine";

/** `call` = show the care-team number button. A helper's page leaves it off: that number is the patient's own, kept on their phone. */
export function FeverCard({ id = "fever", call = true, always = true }: { id?: string; call?: boolean; always?: boolean }) {
  return (
    <section className="card fever" id={id} aria-labelledby={`${id}-h`}>
      <div className="t">
        <Thermometer className="ico big" aria-hidden="true" />
        <div>
          <h3 id={`${id}-h`}>{en["fever-1"]}</h3>
          <p className="now">{en["fever-2"]}</p>
        </div>
      </div>
      <p>{en["fever-3"]} {en["fever-4"]}</p>
      <p>{en["fever-5"]}</p>
      {always ? <AlwaysLine className="always-line" /> : null}
      {call ? <CallButton /> : null}
      <p className="src">Source: CDC, “Fever” page for people with cancer (rule fever-call). {call ? en["priv-phone"] : null}</p>
    </section>
  );
}
