import { create } from "zustand";
import type { Country, Period } from "../lib/history/types";

/**
 * Country Studies progress, kept on this device: the chosen period, mastered
 * flashcards, the best full-quiz score per period, Olympiad stats and the last
 * screen, per country. Saved to localStorage on every change.
 */
export const HISTORY_KEY = "quizzical-club:history:v1";

export interface OlympiadStats {
  rounds: number;
  right: number;
  total: number;
  best: number | null;
}

export interface CountryProgress {
  period: Period;
  mastered: number[];
  quizBest: Partial<Record<Period, number>>;
  olympiad: OlympiadStats;
  last: string | null;
}

const empty = (): CountryProgress => ({
  period: "all",
  mastered: [],
  quizBest: {},
  olympiad: { rounds: 0, right: 0, total: 0, best: null },
  last: null,
});

interface HistoryState {
  progress: Record<Country, CountryProgress>;
  setPeriod: (c: Country, p: Period) => void;
  toggleMastered: (c: Country, card: number) => void;
  recordQuiz: (c: Country, p: Period, score: number) => void;
  recordRound: (c: Country, right: number, total: number) => void;
  setLast: (c: Country, view: string) => void;
}

function load(): Record<Country, CountryProgress> {
  try {
    const raw = globalThis.localStorage?.getItem(HISTORY_KEY);
    const s = raw ? JSON.parse(raw) : null;
    return { uk: { ...empty(), ...(s?.uk ?? {}) }, us: { ...empty(), ...(s?.us ?? {}) } };
  } catch {
    return { uk: empty(), us: empty() };
  }
}

function save(p: Record<Country, CountryProgress>): void {
  try {
    globalThis.localStorage?.setItem(HISTORY_KEY, JSON.stringify(p));
  } catch {
    /* storage full or blocked: progress lasts this session */
  }
}

export const useHistory = create<HistoryState>((set, get) => {
  const update = (c: Country, f: (p: CountryProgress) => CountryProgress) => {
    const progress = { ...get().progress, [c]: f(get().progress[c]) };
    save(progress);
    set({ progress });
  };
  return {
    progress: load(),
    setPeriod: (c, period) => update(c, (p) => ({ ...p, period })),
    toggleMastered: (c, card) =>
      update(c, (p) => ({ ...p, mastered: p.mastered.includes(card) ? p.mastered.filter((x) => x !== card) : [...p.mastered, card] })),
    recordQuiz: (c, period, score) =>
      update(c, (p) => (p.quizBest[period] != null && p.quizBest[period]! >= score ? p : { ...p, quizBest: { ...p.quizBest, [period]: score } })),
    recordRound: (c, right, total) =>
      update(c, (p) => {
        const pct = Math.round((right / total) * 100);
        const o = p.olympiad;
        return { ...p, olympiad: { rounds: o.rounds + 1, right: o.right + right, total: o.total + total, best: o.best == null ? pct : Math.max(o.best, pct) } };
      }),
    setLast: (c, view) => update(c, (p) => (p.last === view ? p : { ...p, last: view })),
  };
});
