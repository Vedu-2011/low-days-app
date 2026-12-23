"use client";
export function PrintNow() {
  return <button type="button" className="btn primary noprint" onClick={() => window.print()}>Print this page</button>;
}
