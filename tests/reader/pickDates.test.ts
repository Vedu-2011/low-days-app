import { describe, expect, it } from "vitest";
import { pickFormDates } from "@/lib/reader/pickDates";

describe("pickFormDates (which 3 dates the start form gets)", () => {
  const six = ["2026-11-02", "2026-11-16", "2026-11-30", "2026-12-14", "2026-12-28", "2027-01-11"];
  it("keeps everything when there are 3 or fewer, sorted and without duplicates", () => {
    expect(pickFormDates(["2026-12-29", "2026-12-15", "2026-12-15"], "2026-12-18")).toEqual({ picked: ["2026-12-15", "2026-12-29"], dropped: 0 });
  });
  it("starts at the latest visit that is today or earlier", () => {
    expect(pickFormDates(six, "2026-12-18")).toEqual({ picked: ["2026-12-14", "2026-12-28", "2027-01-11"], dropped: 3 });
  });
  it("never runs past the end of the list", () => {
    expect(pickFormDates(six, "2027-03-01").picked).toEqual(["2026-12-28", "2027-01-11", "2026-12-14"].sort());
  });
  it("when every date is in the future, starts at the first", () => {
    expect(pickFormDates(six, "2026-10-01").picked).toEqual(["2026-11-02", "2026-11-16", "2026-11-30"]);
  });
  it("with no 'today' it still returns 3", () => {
    expect(pickFormDates(six, "").picked).toHaveLength(3);
  });
});
