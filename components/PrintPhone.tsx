"use client";
import { ui } from "@/lib/i18n/ui";
import { useSavedPhone } from "./usePhone";

/** Care-team number on the fridge sheet. Read from this browser only; if none is saved, a blank line to write on. */
export function PrintPhone() {
  const phone = useSavedPhone();
  return (
    <section className="card print-phone" aria-labelledby="pp-h">
      <h2 id="pp-h" style={{ marginTop: 0 }}>{ui.printSheet.phoneTitle}</h2>
      <p className="phone-line" data-testid="print-phone">{phone ? phone : <span aria-label={ui.printSheet.phoneBlank}>{"_".repeat(24)}</span>}</p>
    </section>
  );
}
