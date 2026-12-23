import { describe, expect, it } from "vitest";
import { DRUGS, editDistance, findRegimen, matchDrug, normalizeName } from "@/lib/rules";

describe("matchDrug: brand and generic names", () => {
  it.each([
    ["oxaliplatin", "oxaliplatin"], ["Oxaliplatin", "oxaliplatin"], ["Eloxatin", "oxaliplatin"],
    ["Xeloda", "capecitabine"], ["Adriamycin", "doxorubicin"], ["Cytoxan", "cyclophosphamide"],
    ["Taxotere", "docetaxel"], ["Taxol", "paclitaxel"], ["Paraplatin", "carboplatin"], ["Platinol", "cisplatin"],
    ["Gemzar", "gemcitabine"], ["Camptosar", "irinotecan"], ["Rituxan", "rituximab"], ["Alimta", "pemetrexed"],
    ["Neulasta", "pegfilgrastim"], ["Neupogen", "filgrastim"],
  ])("%s -> %s", (input, generic) => {
    const m = matchDrug(input);
    expect(m.generic).toBe(generic);
    expect(m.needsConfirm).toBe(false);
  });
});

describe("matchDrug: misspellings and everyday names", () => {
  it.each(["oxalyplatin", "oxaliplaten", "oxiliplatin", "oxaliplatine", "OXALIPLATIN ", "oxali-platin"])(
    "%s -> oxaliplatin", (input) => expect(matchDrug(input).generic).toBe("oxaliplatin"));

  it.each(["5 fu", "5-fu", "5fu", "5-FU", "flourouracil", "fluorouracel"])("%s -> fluorouracil", (input) =>
    expect(matchDrug(input).generic).toBe("fluorouracil"));

  it.each([["red devil", "doxorubicin"], ["carbo", "carboplatin"], ["cis", "cisplatin"], ["gem", "gemcitabine"], ["folinic acid", "leucovorin"]])(
    "nickname %s -> %s", (input, generic) => {
      const m = matchDrug(input);
      expect(m.generic).toBe(generic);
      expect(m.status).toBe("nickname");
    });

  it("a spelling the app guessed itself is flagged for confirmation, never silent", () => {
    const m = matchDrug("oxaliplatn"); // one letter missing, not in drugs.json
    expect(m.status).toBe("fuzzy");
    expect(m.generic).toBe("oxaliplatin");
    expect(m.needsConfirm).toBe(true);
  });

  it("swapped letters are caught as one edit", () => {
    const m = matchDrug("cisplaitn");
    expect(m.generic).toBe("cisplatin");
    expect(m.needsConfirm).toBe(true);
  });

  it("'oxali platin' (with a space) is NOT matched: RxNorm did not resolve it", () => {
    const m = matchDrug("oxali platin");
    expect(m.status).toBe("none");
    expect(m.generic).toBeUndefined();
  });

  it("'carbo platin' and 'cis platin' are not matched either", () => {
    expect(matchDrug("carbo platin").status).toBe("none");
    expect(matchDrug("cis platin").status).toBe("none");
  });
});

describe("matchDrug: never guesses a wrong drug", () => {
  it.each(["pembrolizumab", "Keytruda", "temozolomide", "melphalan", "aspirin", "milk", "dentist", "", "   ", "xyz"])(
    "%j -> no match", (input) => expect(matchDrug(input).status).toBe("none"));

  it("two different drugs never match each other by spelling", () => {
    for (const d of DRUGS) {
      const m = matchDrug(d.generic);
      expect(m.generic).toBe(d.generic);
      expect(m.status).toBe("exact");
    }
    expect(matchDrug("cisplatin").generic).not.toBe("carboplatin");
    expect(matchDrug("docetaxel").generic).not.toBe("paclitaxel");
  });

  it("every spelling variant listed in drugs.json resolves to its own drug", () => {
    for (const d of DRUGS) {
      for (const v of d.spelling_variants_verified) expect(matchDrug(v).generic, v).toBe(d.generic);
      for (const b of [...d.brands, ...d.brands_retired_in_rxnorm]) expect(matchDrug(b).generic, b).toBe(d.generic);
    }
  });

  it("every guess RxNorm refused stays refused (unless it is a named hand-added everyday name)", () => {
    for (const d of DRUGS) {
      for (const g of d.spelling_guesses_not_matched) {
        const m = matchDrug(g);
        expect(["none", "nickname"], g).toContain(m.status);
        if (m.status === "nickname") expect(m.generic).toBe(d.generic); // e.g. "folinic acid" = leucovorin (DRUGS.md)
      }
    }
  });
});

describe("helpers", () => {
  it("normalizes case, dashes and accents", () => {
    expect(normalizeName("  5-FU ")).toBe("5fu");
    expect(normalizeName("Cytoxán")).toBe("cytoxan");
  });
  it("edit distance counts a swap as one edit", () => {
    expect(editDistance("cisplatin", "cisplaitn")).toBe(1);
    expect(editDistance("abc", "abc")).toBe(0);
    expect(editDistance("cisplatin", "carboplatin")).toBeGreaterThan(3);
  });
});

describe("findRegimen", () => {
  it.each([
    ["mFOLFOX6 every 2 weeks", "folfox", true], ["FOLFOX4", "folfox", true], ["CAPOX plan", "capox", true], ["XELOX", "capox", true],
    ["FOLFIRINOX q2wks", "folfirinox", true], ["R-CHOP, 6 cycles", "r-chop", false], ["R  CHOP   -   cycles", "r-chop", false],
    ["AC chemo", "ac", false], ["TC x 4", "tc", false],
  ])("%s -> %s", (text, id, ox) => {
    const r = findRegimen(text);
    expect(r?.regimenId).toBe(id);
    expect(r?.has_oxaliplatin).toBe(ox);
  });
  it("FOLFOX expands to oxaliplatin + fluorouracil + leucovorin", () => {
    expect(findRegimen("FOLFOX")?.drugs).toEqual(["oxaliplatin", "fluorouracil", "leucovorin"]);
  });
  it("FOLFIRINOX is not mistaken for FOLFOX", () => {
    expect(findRegimen("FOLFIRINOX")?.regimenId).toBe("folfirinox");
  });
  it("two-letter names only count in capitals (so 'ac' or 'tc' in a sentence do not match)", () => {
    expect(findRegimen("the ac is on, tc is gone")).toBeNull();
    expect(findRegimen("grocery list: milk, eggs")).toBeNull();
  });
});
