import { makeKeyFacts, type KeyFacts } from "./keyFacts";
import { makeHighlighter, type Piece } from "./richText";
import type { Chapter, Country, CountryData, DrillsData, HistoryMeta } from "./types";

/**
 * Country Studies data loads on first use (its own bundle chunks, ~750 KB),
 * so the rest of the app starts as fast as before.
 */
export interface HistoryBundle {
  country: Country;
  meta: HistoryMeta;
  data: CountryData;
  drills: DrillsData | null;
  keyFacts: (e: Chapter, n: number) => KeyFacts;
  rich: (text: string, query?: string, highlight?: boolean) => Piece[];
}

const cache = new Map<Country, Promise<HistoryBundle>>();

export function loadHistory(country: Country): Promise<HistoryBundle> {
  let p = cache.get(country);
  if (!p) {
    p = (async () => {
      const meta = (await import("../../data/history/meta.json")).default as unknown as HistoryMeta;
      const data = (
        country === "uk" ? (await import("../../data/history/uk.json")).default : (await import("../../data/history/us.json")).default
      ) as unknown as CountryData;
      const drills = country === "uk" ? ((await import("../../data/history/drills.json")).default as unknown as DrillsData) : null;
      return { country, meta, data, drills, keyFacts: makeKeyFacts(meta, data), rich: makeHighlighter(meta.KR_SRC) };
    })();
    p.catch(() => cache.delete(country)); // a failed load can be retried
    cache.set(country, p);
  }
  return p;
}
