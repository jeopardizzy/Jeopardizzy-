import type { CountryData, Monarch, Pair, Period, PrimeMinister } from "./types";

/**
 * Study periods of British history and which items fall in each, exactly as
 * the original Country Studies page splits them. US History has one period.
 */
export const UK_PERIODS: Period[] = ["all", "med", "tud", "ris", "ind", "pre"];

/** "med" → "m": the letter the timeline, glossary and Olympiad data use */
export const periodLetter = (p: Period): string => p[0];

export type ListKind = "n" | "f" | "c" | "q" | "t";

/** Is item i of a list (notes, figures, cards, questions, prompts) in the period? */
export function inPeriod(d: CountryData, kind: ListKind, i: number, p: Period): boolean {
  if (p === "all" || !d.NB) return true;
  const b = d.NB[kind];
  const e = b[3] == null ? Infinity : b[3];
  switch (p) {
    case "med":
      return i < b[0];
    case "tud":
      return i >= b[0] && i < b[1];
    case "ris":
      return i >= b[1] && i < b[2];
    case "ind":
      return i >= b[2] && i < e;
    case "pre":
      return i >= e;
  }
}

/** indexes of a list's items in the period */
export function indexesIn(d: CountryData, kind: ListKind, length: number, p: Period): number[] {
  const out: number[] = [];
  for (let i = 0; i < length; i++) if (inPeriod(d, kind, i, p)) out.push(i);
  return out;
}

export function timelineIn(d: CountryData, p: Period, category: string) {
  return d.TL.filter((t) => (p === "all" || t[5].includes(periodLetter(p))) && (category === "all" || t[2] === category)).sort(
    (a, b) => a[0] - b[0],
  );
}

export function glossaryIn(d: CountryData, p: Period, query: string) {
  const q = query.toLowerCase().trim();
  return d.GLOSS.filter((g) => (p === "all" || g[2] === periodLetter(p)) && (!q || `${g[0]} ${g[1]}`.toLowerCase().includes(q))).sort(
    (a, b) => a[0].localeCompare(b[0]),
  );
}

/** A diagram belongs to the period of the chapter it illustrates. */
export function diagramsIn(d: CountryData, p: Period): number[] {
  const out: number[] = [];
  for (const [chapter, ids] of Object.entries(d.DGM)) {
    if (inPeriod(d, "n", Number(chapter), p)) out.push(...ids);
  }
  return out.sort((a, b) => a - b);
}

/** Olympiad pairs in the period (US History has one period). */
export function bankIn(d: CountryData, p: Period): Pair[] {
  return p === "all" ? d.BANK : d.BANK.filter((b) => b[4] === periodLetter(p));
}

const firstYear = (s: string) => Number((s.match(/\d{4}/) ?? ["0"])[0]);

export function monarchInPeriod(m: Monarch, p: Period): boolean {
  const y = firstYear(m.years);
  switch (p) {
    case "all":
      return true;
    case "med":
      return y < 1485;
    case "tud":
      return y >= 1485 && y < 1688;
    case "ris":
      return y >= 1688 && y < 1815;
    case "ind":
      return y >= 1815 && y < 1910;
    case "pre":
      return y >= 1910;
  }
}

/** The office of Prime Minister began in 1721, so there are none before Rise of Power. */
export function primeMinisterInPeriod(pm: PrimeMinister, p: Period): boolean {
  const y = pm.s;
  switch (p) {
    case "all":
      return true;
    case "ris":
      return y < 1815;
    case "ind":
      return y >= 1815 && y < 1910;
    case "pre":
      return y >= 1910;
    default:
      return false;
  }
}

/** Years in a reign ("1066–1087" → 21), or null for odd formats. */
export function reignLength(years: string): number | null {
  const r = /^(\d{4})–(\d{4})$/.exec(years);
  return r ? Number(r[2]) - Number(r[1]) : null;
}

/** "1721–42, 1743–54" style term list for a prime minister. */
export function termsLabel(pm: PrimeMinister): string {
  return pm.t
    .map(([x, z]) => {
      if (z == null) return `${x}–present`;
      if (z === x) return String(x);
      return `${x}–${String(x).slice(0, 2) === String(z).slice(0, 2) ? String(z).slice(2) : z}`;
    })
    .join(", ");
}

/** Estimated reading time of a chapter, ~200 words a minute. */
export function readMinutes(items: [string, string][]): number {
  const words = items.reduce((a, [k, x]) => a + (k === "h" ? 0 : x.split(/\s+/).length), 0);
  return Math.max(1, Math.round(words / 200));
}
