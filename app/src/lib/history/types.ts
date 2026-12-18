/**
 * Country Studies data, as extracted from the original study page by
 * tools/history/extract.cjs (app/src/data/history/*.json). Tuples keep the
 * page's own layout so the data can be regenerated without hand edits.
 */

/** h = heading, p = highlighted text box, c = "Connect the dots" aside, b = "Label: text" point */
export type NoteItem = ["h" | "p" | "c" | "b", string];
export interface Chapter {
  t: string;
  i: NoteItem[];
}

/** [sort year, date label, category M/B/L/S, title, text, period letters e.g. "m" or "mt"] */
export type TimelineEvent = [number, string, string, string, string, string];
/** [name, group, dates, summary, chapter quotes (US only)] */
export type Figure = [string, string, string, string, string[]?];
/** [category D/B/M/L, front, back] */
export type Card = [string, string, string];
/** [question, right answer, wrong, wrong, wrong, explanation] */
export type Question = [string, string, string, string, string, string];
/** [title, prompt, model answer points] */
export type Prompt = [string, string, string[]];
/** [term, definition, period letter] */
export type GlossTerm = [string, string, string];
/** [mode, left, right, year or null, period letter] */
export type Pair = [string, string, string, number | null, string];

/** Item counts per period boundary for each list, e.g. notes [8, 14, 20, 24]. */
export interface PeriodBounds {
  n: number[];
  f: number[];
  c: number[];
  q: number[];
  t: number[];
}

export interface CountryData {
  NOTES: Chapter[];
  TL: TimelineEvent[];
  FIG: Figure[];
  CARDS: Card[];
  QS: Question[];
  CT: Prompt[];
  /** diagram HTML, bundled content written for this course */
  DGS: string[];
  GLOSS: GlossTerm[];
  BANK: Pair[];
  ERAS: string[];
  /** chapter index → diagram indexes shown at the top of that chapter */
  DGM: Record<string, number[]>;
  PL: Record<string, string>;
  PY: Record<string, string>;
  PC2: Record<string, string>;
  HERO: Record<string, [string, string, string]>;
  NB?: PeriodBounds;
  /** US: figure groups id → [label, colour] */
  GROUPS?: Record<string, [string, string]>;
}

export interface Monarch {
  name: string;
  epithet?: string;
  years: string;
  dynasty: string;
  motto?: string;
  achievements: string[];
  tags: string[];
  controversy?: string;
}

export interface Dynasty {
  id: string;
  name: string;
  years: string;
  color: string;
}

export interface PrimeMinister {
  /** name, full name, party */
  n: string;
  f: string;
  p: string;
  /** terms: [from, to | null] */
  t: [number, number | null][];
  y: string;
  /** born–died */
  l: string;
  /** era group id */
  g: string;
  /** key events, tags, one-line summary, quote, GOV.UK link */
  e: string[];
  k: string[];
  c?: string;
  q?: string;
  u: string;
  /** first year in office */
  s: number;
}

export interface DrillsData {
  MON: Monarch[];
  DYN: Dynasty[];
  PM: PrimeMinister[];
  PMG: Dynasty[];
  UGOV: string;
}

export interface HistoryMeta {
  CATN: Record<string, string>;
  FCAT: Record<string, string>;
  OMODES: [string, string][];
  GP: Record<string, string>;
  KR_SRC: string;
  KR_DATE_SRC: string;
  KF: { STOP: string; TITLE: string; NOTP: string[]; NOTF: string[] };
}

export type Country = "uk" | "us";
export type Period = "all" | "med" | "tud" | "ris" | "ind" | "pre";
