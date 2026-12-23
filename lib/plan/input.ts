import sam from "@/public-data/sample/sam.json";
import { z } from "zod";
import { IsoDate, parseCycles, type Cycle } from "../schema";
import { readDrugText } from "./drugs";
import { zipToCounty, type CountyInfo } from "../zip";
import type { OxaliplatinAnswer } from "../rules/types";

export interface PlanInput {
  cycles: Cycle[];
  county: CountyInfo;
  zip: string;
  oxaliplatin: OxaliplatinAnswer;
  careTeamWindow: { from_day: number; to_day: number } | null;
  drugText: string;
  demo: boolean;
}

export type InputResult = { ok: true; input: PlanInput } | { ok: false; error: string };
type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? "" : v ?? "");

export function parseWindow(raw: string): { from_day: number; to_day: number } | null | "bad" {
  if (!raw.trim()) return null;
  const m = /^(\d{1,2})\s*[-–]\s*(\d{1,2})$/.exec(raw.trim());
  if (!m) return "bad";
  const [from, to] = [Number(m[1]), Number(m[2])];
  return from >= 0 && to >= from && to <= 60 ? { from_day: from, to_day: to } : "bad";
}

/** Reads the plan from the URL: d=dates (comma list), z=ZIP, o=yes|no|unsure, w=5-9, x=drug text, demo=sam. */
export function parsePlanInput(params: Params, today: string): InputResult {
  const demo = one(params.demo) === "sam";
  const joined = [one(params.d), one(params.d1), one(params.d2), one(params.d3)].filter(Boolean).join(",");
  const rawDates = (demo ? sam.dates.join(",") : joined).split(",").map((s) => s.trim()).filter(Boolean);
  const zip = demo ? sam.zip : one(params.z);
  const oxa = demo ? sam.oxaliplatin : one(params.o) || "unsure";
  const drugText = demo ? sam.regimen : one(params.x);

  if (rawDates.length === 0) return { ok: false, error: "Please add at least one chemo date." };
  for (const d of rawDates) if (!IsoDate.safeParse(d).success) return { ok: false, error: `“${d}” is not a real date. Please check it.` };
  const zr = zipToCounty(zip);
  if (!zr.ok) return { ok: false, error: zr.error === "bad_format" ? "A ZIP code has 5 numbers. Please check it." : "We can't find that ZIP code. Please check it." };
  const o = z.enum(["yes", "no", "unsure"]).safeParse(oxa);
  if (!o.success) return { ok: false, error: "Please answer the oxaliplatin question." };
  const win = parseWindow(one(params.w));
  if (win === "bad") return { ok: false, error: "The first day must come before the last day. Please check your numbers." };

  const match = readDrugText(drugText);
  const parsed = parseCycles(rawDates.map((d) => ({
    drug_names: match.drug_names, infusion_date: d, regimen_label: match.regimen, confidence: "sure", source: "typed",
    ...(match.unmatched.length ? { unmatched: match.unmatched } : {}),
  })), today);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  return { ok: true, input: { cycles: parsed.cycles, county: zr.value, zip, oxaliplatin: o.data, careTeamWindow: win, drugText, demo } };
}

/** Back to a query string (used for links between pages). Own device only; the share link uses an opaque code instead. */
export function toQuery(i: PlanInput): string {
  const q = new URLSearchParams();
  if (i.demo) { q.set("demo", "sam"); return q.toString(); }
  q.set("d", i.cycles.map((c) => c.infusion_date).join(","));
  q.set("z", i.zip);
  q.set("o", i.oxaliplatin);
  if (i.careTeamWindow) q.set("w", `${i.careTeamWindow.from_day}-${i.careTeamWindow.to_day}`);
  if (i.drugText) q.set("x", i.drugText);
  return q.toString();
}
