import type { Pair } from "./types";
import { shuffle } from "../random";

/**
 * Olympiad matching rounds, as in the original page: pairs drawn fresh each
 * round, no left or right side repeated, the right column shuffled.
 */
export interface Round {
  items: Pair[];
  /** order[j] = index into items of the j-th right-hand option */
  order: number[];
}

/** Era number (index into ERAS) of a pair, from its year and period letter. */
export function eraOf(year: number | null, period: string, us: boolean): number {
  if (year == null) return 0;
  if (us) return year < 1520 ? 1 : year < 1580 ? 2 : 3;
  switch (period) {
    case "m":
      return year < 1216 ? 1 : year < 1337 ? 2 : 3;
    case "t":
      return year < 1558 ? 4 : year < 1603 ? 5 : 6;
    case "i":
      return year < 1850 ? 10 : year < 1880 ? 11 : 12;
    case "p":
      return year < 1939 ? 13 : year < 1970 ? 14 : 15;
    default:
      return year < 1714 ? 7 : year < 1760 ? 8 : 9;
  }
}

/** Which eras can be picked in a period (UK); index 0 is "All Eras". */
export function erasForPeriod(period: string, eraCount: number): number[] {
  const all = Array.from({ length: eraCount }, (_, i) => i);
  const ranges: Record<string, [number, number]> = { med: [1, 3], tud: [4, 6], ris: [7, 9], ind: [10, 12], pre: [13, 15] };
  const r = ranges[period];
  return r ? all.filter((i) => i === 0 || (i >= r[0] && i <= r[1])) : all;
}

export function newRound(
  bank: Pair[],
  opts: { mode: string; size: number; era: number; us: boolean },
  rng: () => number = Math.random,
  from?: Pair[],
): Round {
  const src = shuffle(
    from ? [...from] : bank.filter((b) => (opts.mode === "mixed" || b[0] === opts.mode) && (!opts.era || eraOf(b[3], b[4], opts.us) === opts.era)),
    rng,
  );
  const cap = from ? from.length : opts.size;
  const left = new Set<string>();
  const right = new Set<string>();
  const items: Pair[] = [];
  for (const x of src) {
    const l = x[1].toLowerCase();
    const r = x[2].toLowerCase();
    if (left.has(l) || right.has(r)) continue;
    left.add(l);
    right.add(r);
    items.push(x);
    if (items.length >= cap) break;
  }
  return { items, order: shuffle(items.map((_, i) => i), rng) };
}

/** Pairs linked right; returns the score and the missed pairs to practise again. */
export function checkRound(round: Round, links: Record<number, number>): { right: number; missed: Pair[] } {
  let right = 0;
  const missed: Pair[] = [];
  round.items.forEach((x, i) => (links[i] === i ? right++ : missed.push(x)));
  return { right, missed };
}
