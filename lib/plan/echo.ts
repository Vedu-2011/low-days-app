type Params = Record<string, string | string[] | undefined>;

export interface Prefill { d1: string; d2: string; d3: string; x: string; z: string; o: "yes" | "no" | "unsure"; w: string }

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? "" : v ?? "");
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 120;

/** What a person typed, cleaned so it is safe to put back in the form (short, plain, right shape). */
export function prefillFrom(sp: Params): Prefill {
  const list = one(sp.d).split(",").map((s) => s.trim()).filter(Boolean);
  const pick = (k: string, i: number) => { const v = one(sp[k]).trim() || list[i] || ""; return DATE.test(v) ? v : ""; };
  const o = one(sp.o);
  return {
    d1: pick("d1", 0), d2: pick("d2", 1), d3: pick("d3", 2),
    x: one(sp.x).slice(0, MAX_TEXT), z: one(sp.z).replace(/\D/g, "").slice(0, 5),
    o: o === "yes" || o === "no" ? o : "unsure", w: one(sp.w).replace(/[^\d\s\-–]/g, "").trim().slice(0, 8),
  };
}

/** The "fix one thing" page, with what the person already typed sent back so they do not start over. Stays in the browser's address bar only. */
export function startErrorHref(startPath: "/start" | "/es/start", error: string, sp: Params): string {
  const p = prefillFrom(sp);
  const q = new URLSearchParams({ error });
  for (const [k, v] of Object.entries(p)) if (v && !(k === "o" && v === "unsure")) q.set(k, v);
  return `${startPath}?${q.toString()}`;
}
