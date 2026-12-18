import { describe, expect, it } from "vitest";
import uk from "../../src/data/history/uk.json";
import us from "../../src/data/history/us.json";
import drills from "../../src/data/history/drills.json";
import meta from "../../src/data/history/meta.json";
import type { CountryData, DrillsData, HistoryMeta, Period } from "../../src/lib/history/types";
import {
  UK_PERIODS,
  bankIn,
  diagramsIn,
  glossaryIn,
  inPeriod,
  indexesIn,
  monarchInPeriod,
  primeMinisterInPeriod,
  reignLength,
  termsLabel,
  timelineIn,
} from "../../src/lib/history/periods";
import { checkRound, eraOf, erasForPeriod, newRound } from "../../src/lib/history/olympiad";
import { makeKeyFacts } from "../../src/lib/history/keyFacts";
import { makeHighlighter, splitLabel } from "../../src/lib/history/richText";
import { canUseHistoryPeriod } from "../../src/lib/access";
import { mulberry32 } from "../../src/lib/random";

const UK = uk as unknown as CountryData;
const US = us as unknown as CountryData;
const DR = drills as unknown as DrillsData;
const META = meta as unknown as HistoryMeta;
const PERIODS = UK_PERIODS.filter((p) => p !== "all") as Period[];

describe("Country Studies data", () => {
  it("has the full course: 50 British chapters, US section 1, monarchs and prime ministers", () => {
    expect(UK.NOTES).toHaveLength(50);
    expect(UK.QS.length).toBeGreaterThanOrEqual(200);
    expect(UK.BANK.length).toBeGreaterThan(1500);
    expect(US.NOTES.length).toBeGreaterThan(0);
    expect(DR.MON).toHaveLength(42);
    expect(DR.PM).toHaveLength(59);
  });

  it("every quiz question has a question, four distinct options and an explanation", () => {
    for (const d of [UK, US]) {
      for (const q of d.QS) {
        expect(q).toHaveLength(6);
        expect(new Set(q.slice(1, 5).map((x) => x.trim().toLowerCase())).size).toBe(4);
        expect(q.every((x) => typeof x === "string" && x.trim())).toBe(true);
      }
    }
  });

  it("flashcards, prompts, pairs and glossary are complete", () => {
    for (const d of [UK, US]) {
      expect(d.CARDS.every((c) => c[0] in META.FCAT && c[1].trim() && c[2].trim())).toBe(true);
      expect(d.CT.every((c) => c[0].trim() && c[1].trim() && c[2].length > 0)).toBe(true);
      expect(d.BANK.every((b) => META.OMODES.some(([m]) => m === b[0]) && b[1].trim() && b[2].trim())).toBe(true);
      expect(d.GLOSS.every((g) => g[0].trim() && g[1].trim())).toBe(true);
      expect(d.NOTES.every((n) => n.t && n.i.every(([k, x]) => "hpcb".includes(k) && x.trim()))).toBe(true);
    }
  });

  it("diagrams are plain layout HTML: no scripts, handlers, links or embeds", () => {
    const allowedTags = new Set(["figure", "figcaption", "div", "b", "span", "h5", "i"]);
    for (const html of [...UK.DGS, ...US.DGS]) {
      for (const [, tag] of html.matchAll(/<\/?([a-zA-Z0-9]+)/g)) expect(allowedTags.has(tag.toLowerCase())).toBe(true);
      for (const [, attr] of html.matchAll(/\s([a-zA-Z-]+)=/g)) expect(["class", "style", "aria-hidden"]).toContain(attr.toLowerCase());
      expect(html).not.toMatch(/javascript:|url\(|expression\(/i);
    }
  });
});

describe("all ages (no alcohol, drug or tobacco content)", () => {
  // same list as tools/history/clean.cjs, which removes them when the data is extracted
  const BANNED =
    /\b(opium|tobacco|gin|alcohol\w*|beer|ales?|alehouses?|wine|whisk(?:e)?y|rum|brandy|drunk\w*|drinking|liquor|tavern\w*|pubs?|brew(?:er|ery|eries|ing)|drugs?|addict\w*|smok(?:er|ers|ed|ing)|cigar\w*|narcotic\w*|cocaine|heroin|cannabis|intoxicat\w*|prohibition)\b/i;

  it("no course text names one", () => {
    const found: string[] = [];
    const walk = (x: unknown, path: string) => {
      if (typeof x === "string") {
        const plain = x.replace(/<[^>]+>/g, " ");
        const m = plain.match(BANNED);
        if (m) found.push(`${path}: ${m[0]}`);
      } else if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${path}[${i}]`));
      else if (x && typeof x === "object") Object.entries(x).forEach(([k, y]) => walk(y, `${path}.${k}`));
    };
    walk(uk, "uk");
    walk(us, "us");
    walk(drills, "drills");
    expect(found).toEqual([]);
  });

  it("the Opium Wars appear under their other name", () => {
    expect(UK.TL.some((t) => t[3].includes("First Anglo-Chinese War"))).toBe(true);
  });
});

describe("periods", () => {
  it("every chapter, card, question, prompt and figure belongs to exactly one British period", () => {
    for (const [kind, list] of [
      ["n", UK.NOTES],
      ["c", UK.CARDS],
      ["q", UK.QS],
      ["t", UK.CT],
      ["f", UK.FIG],
    ] as const) {
      for (let i = 0; i < list.length; i++) {
        expect(PERIODS.filter((p) => inPeriod(UK, kind, i, p))).toHaveLength(1);
      }
    }
  });

  it("each period has chapters, cards, questions, timeline events and Olympiad pairs", () => {
    for (const p of PERIODS) {
      expect(indexesIn(UK, "n", UK.NOTES.length, p).length).toBeGreaterThan(0);
      expect(indexesIn(UK, "c", UK.CARDS.length, p).length).toBeGreaterThan(0);
      expect(indexesIn(UK, "q", UK.QS.length, p).length).toBeGreaterThan(0);
      expect(timelineIn(UK, p, "all").length).toBeGreaterThan(0);
      expect(bankIn(UK, p).length).toBeGreaterThan(50);
    }
  });

  it("Medieval is chapters 1–8, starting with the Norman Conquest", () => {
    const med = indexesIn(UK, "n", UK.NOTES.length, "med");
    expect(med).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(UK.NOTES[0].t).toMatch(/^1\. Norman Conquest/);
  });

  it("timeline is sorted and filters by category", () => {
    const tl = timelineIn(UK, "med", "B");
    expect(tl.every((t, i) => i === 0 || tl[i - 1][0] <= t[0])).toBe(true);
    expect(tl.every((t) => t[2] === "B")).toBe(true);
  });

  it("every diagram shows in exactly one period", () => {
    const seen = PERIODS.flatMap((p) => diagramsIn(UK, p)).sort((a, b) => a - b);
    expect(seen).toEqual(UK.DGS.map((_, i) => i));
  });

  it("glossary search matches term or definition, case ignored", () => {
    expect(glossaryIn(UK, "all", "FEUDAL").some((g) => g[0] === "Feudalism")).toBe(true);
    expect(glossaryIn(UK, "pre", "feudalism")).toHaveLength(0);
  });

  it("monarchs and prime ministers by period", () => {
    expect(DR.MON.filter((m) => monarchInPeriod(m, "med"))[0].name).toBe("William I");
    expect(DR.PM.filter((p) => primeMinisterInPeriod(p, "med"))).toHaveLength(0);
    expect(DR.PM.filter((p) => primeMinisterInPeriod(p, "ris"))[0].n).toBe("Robert Walpole");
    expect(reignLength("1066–1087")).toBe(21);
    expect(termsLabel({ t: [[1721, 1742]] } as never)).toBe("1721–42");
  });
});

describe("Olympiad rounds", () => {
  it("draws the round size with no repeated left or right side", () => {
    const r = newRound(UK.BANK, { mode: "mixed", size: 8, era: 0, us: false }, mulberry32(7));
    expect(r.items).toHaveLength(8);
    expect(new Set(r.items.map((x) => x[1].toLowerCase())).size).toBe(8);
    expect(new Set(r.items.map((x) => x[2].toLowerCase())).size).toBe(8);
    expect([...r.order].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it("filters by task type and era", () => {
    const r = newRound(UK.BANK, { mode: "dates_events", size: 6, era: 1, us: false }, mulberry32(3));
    expect(r.items.every((x) => x[0] === "dates_events" && eraOf(x[3], x[4], false) === 1)).toBe(true);
  });

  it("US eras split 1492–1650 into three", () => {
    expect(eraOf(1492, "m", true)).toBe(1);
    expect(eraOf(1550, "m", true)).toBe(2);
    expect(eraOf(1620, "m", true)).toBe(3);
    for (const e of [1, 2, 3]) expect(US.BANK.some((b) => eraOf(b[3], b[4], true) === e)).toBe(true);
  });

  it("era pills follow the period", () => {
    expect(erasForPeriod("med", UK.ERAS.length)).toEqual([0, 1, 2, 3]);
    expect(erasForPeriod("all", UK.ERAS.length)).toHaveLength(UK.ERAS.length);
  });

  it("scores links and lists the missed pairs", () => {
    const r = newRound(UK.BANK, { mode: "mixed", size: 6, era: 0, us: false }, mulberry32(1));
    const { right, missed } = checkRound(r, { 0: 0, 1: 1, 2: 3 });
    expect(right).toBe(2);
    expect(missed).toHaveLength(4);
  });
});

describe("key facts and highlights", () => {
  it("finds dates, people and terms in the first chapter", () => {
    const kf = makeKeyFacts(META, UK)(UK.NOTES[0], 0);
    expect(kf.dates.some(([d]) => d.includes("1066"))).toBe(true);
    expect(kf.figures.length).toBeGreaterThan(2);
    expect(kf.terms.length).toBeGreaterThan(2);
  });

  it("splits bold, highlights keywords and marks search matches", () => {
    const rich = makeHighlighter(META.KR_SRC);
    const pieces = rich("**William I** won at the Battle of Hastings on Oct 14, 1066.", "hastings");
    expect(pieces.map((p) => p.text).join("")).toBe("William I won at the Battle of Hastings on Oct 14, 1066.");
    expect(pieces.find((p) => p.text === "William I")).toMatchObject({ bold: true, hl: "person" });
    expect(pieces.some((p) => p.hl === "date" && p.text.includes("1066"))).toBe(true);
    expect(pieces.some((p) => p.match && p.text === "Hastings")).toBe(true);
  });

  it("label points", () => {
    expect(splitLabel("Cause: the king died")).toEqual(["Cause:", "the king died"]);
    expect(splitLabel("No label here")).toBeNull();
  });
});

describe("Full Club", () => {
  it("Medieval British History and US History are free; other periods need Full Club", () => {
    expect(canUseHistoryPeriod("uk", "med", false)).toBe(true);
    expect(canUseHistoryPeriod("us", "all", false)).toBe(true);
    for (const p of ["all", "tud", "ris", "ind", "pre"]) {
      expect(canUseHistoryPeriod("uk", p, false)).toBe(false);
      expect(canUseHistoryPeriod("uk", p, true)).toBe(true);
    }
  });
});
