import type { Cycle, CareTeamWindow } from "./vendor";

/** Reader flag kinds. The first four are BUILD-SPEC 4.6; the rest are extra and safe to show as notes. */
export type FlagKind =
  | "year_missing" | "unreadable_drug" | "not_a_calendar" | "date_unsure"
  | "unsupported" | "ambiguous_format" | "growth_shot" | "radiation_ignored" | "skipped_ignored"
  | "override_invalid" | "fever_note" | "oral_start_days" | "ai_unavailable" | "ai_disagrees";

export interface ReaderFlag {
  kind: FlagKind;
  /** Plain words, written to be shown as is ("can't tell", "please check"). */
  detail: string;
  /** "check" asks the person to confirm; "info" is just a note. */
  severity: "check" | "info";
  dates?: string[];
}

export type ReaderStatus = "ok" | "needs_check" | "reject";

export interface ReaderResult {
  status: ReaderStatus;
  cycles: Cycle[];
  flags: ReaderFlag[];
  /** Care-team low-day window found in the text (valid ones only). */
  careTeamWindow: CareTeamWindow | null;
  /** ZIP found in the text, as typed (the app checks it). */
  zip: string | null;
  /** A temperature of 100.4 F or more was written on the calendar: show the fever card first. */
  feverNote: boolean;
  /** "text" = typed-text parser only; "model" = Claude read it and code checked it. */
  method: "text" | "model";
  /** Dates the code threw out (not real, too old, too far ahead...). Never silently dropped: shown to the person. */
  rejectedDates: { raw: string; message: string; suggestion?: string }[];
  /** For ?-MM-DD dates when no year is written: the questions to ask. */
  usage?: { input_tokens: number; output_tokens: number };
}

export type ReaderInput =
  | { kind: "text"; text: string }
  | { kind: "image"; mediaType: "image/png" | "image/jpeg" | "application/pdf"; base64: string };

export const MAX_TEXT_BYTES = 20 * 1024;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
