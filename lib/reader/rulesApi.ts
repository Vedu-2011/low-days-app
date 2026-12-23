// One import point for what the reader needs from lib/rules (ct1 can change the path in one place).
export {
  addDays, diffDays, makeISO, isRealISODate, CareTeamWindowSchema, checkInfusionDate, validateCycles,
  type CareTeamWindow, type Cycle,
} from "./vendor";
import { weekdayOf } from "./dateFinder";

export function weekdayOfISO(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return weekdayOf(y, m, d);
}
