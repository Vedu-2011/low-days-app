// A process-wide cap on AI calls per day. It protects the Anthropic bill if many visitors (or a script) ask at once.
// In memory, so each server instance keeps its own count (on a host with many instances the real total can be higher):
// the Anthropic key's monthly spend limit in the console is the hard stop. When the cap is hit, the page says "type your dates".
// Set it with AI_DAILY_CAP (calls per day, default 40). LD_AI_DAILY_CAP is the older name and still works if AI_DAILY_CAP is not set.
export const DEFAULT_DAILY_CAP = 40;
export const DAILY_CAP_ENV = "AI_DAILY_CAP";
export const LEGACY_DAILY_CAP_ENV = "LD_AI_DAILY_CAP";

export interface DailyCap {
  /** true = this AI call may go ahead (and is counted). `day` is the person's calendar day, YYYY-MM-DD; a new day starts at 0. */
  take(day: string): boolean;
  /** Calls counted so far for the current day (for tests and health checks). */
  used(): number;
  reset(): void;
}

/** A whole number of 1 or more from the env, else the default. Never throws on a bad value. */
export function capFromEnv(raw: string | undefined, fallback = DEFAULT_DAILY_CAP): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
}

/** The cap for this server: AI_DAILY_CAP, else the older LD_AI_DAILY_CAP, else 40. An empty AI_DAILY_CAP counts as unset. A bad value in the first one falls back to the default (not to the older name). */
export function dailyCapFromEnv(env: Record<string, string | undefined> = process.env): number {
  return capFromEnv(env[DAILY_CAP_ENV] || env[LEGACY_DAILY_CAP_ENV]);
}

export function createDailyCap(max: number = dailyCapFromEnv()): DailyCap {
  let day = "";
  let count = 0;
  return {
    take(today) {
      if (today !== day) { day = today; count = 0; }
      if (count >= max) return false;
      count += 1;
      return true;
    },
    used: () => count,
    reset() { day = ""; count = 0; },
  };
}
