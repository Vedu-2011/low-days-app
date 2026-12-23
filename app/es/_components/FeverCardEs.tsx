import { es } from "@/lib/i18n/es";
import { Thermometer } from "@/components/Icons";
import { xEs } from "../_lib/strings";
import { CallButtonEs } from "./CallButtonEs";
import { AlwaysLineEs } from "./AlwaysLineEs";

/** `call` = show the care-team number button. A helper's page leaves it off: that number is the patient's own, kept on their phone. */
export function FeverCardEs({ id = "fever", call = true, always = true }: { id?: string; call?: boolean; always?: boolean }) {
  return (
    <section className="card fever" id={id} aria-labelledby={`${id}-h`}>
      <div className="t">
        <Thermometer className="ico big" aria-hidden="true" />
        <div>
          <h3 id={`${id}-h`}>{es["fever-1"]}</h3>
          <p className="now">{es["fever-2"]}</p>
        </div>
      </div>
      <p>{es["fever-3"]} {es["fever-4"]}</p>
      <p>{es["fever-5"]}</p>
      {always ? <AlwaysLineEs className="always-line" /> : null}
      {call ? <CallButtonEs /> : null}
      <p className="src">{xEs.sourceLine} {call ? es["priv-phone"] : null}</p>
    </section>
  );
}
