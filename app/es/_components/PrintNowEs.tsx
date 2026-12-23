"use client";
import { xEs } from "../_lib/strings";

export function PrintNowEs() {
  return <button type="button" className="btn primary noprint" onClick={() => window.print()}>{xEs.printNow}</button>;
}
