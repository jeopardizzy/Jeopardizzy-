import { builderCategories } from "./board";
import { hashString, mulberry32, shuffle } from "./random";

/**
 * The Weekly Board: one solo 5×5 board, the same for every player all week,
 * ranked on Game Center and Google Play Games (docs/leaderboard-plan.md).
 * Pure rules, no store or platform access here.
 *
 * The week turns Sunday 07:00 UTC, the moment Play Games resets its weekly
 * view (midnight UTC-7 all year), and the start of the Game Center recurring
 * board. Week 0 starts Sunday January 4, 2026, 07:00 UTC.
 */
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export const WEEK_ANCHOR_MS = Date.UTC(2026, 0, 4, 7, 0, 0);

/** 10 minutes for the whole board. */
export const WEEKLY_CLOCK_MS = 10 * 60 * 1000;
export const WEEKLY_VALUES = [100, 200, 300, 400, 500] as const;
/** 25 clues × their values = 7,500, plus at most 99 speed bonus. */
export const WEEKLY_MAX_SCORE = 7_599;

export function weekOf(nowMs: number): number {
  return Math.floor((nowMs - WEEK_ANCHOR_MS) / WEEK_MS);
}

export function weekStartMs(week: number): number {
  return WEEK_ANCHOR_MS + week * WEEK_MS;
}

export function weekEndMs(week: number): number {
  return weekStartMs(week + 1);
}

export interface WeeklyClue {
  categoryName: string;
  clue: string;
  answer: string;
  value: (typeof WEEKLY_VALUES)[number];
}

export interface WeeklyBoard {
  week: number;
  categories: string[];
  /** play order: every 100 first, then every 200 … every 500 */
  clues: WeeklyClue[];
}

/** The week's board: 5 tasks from the builder pool, one clue per level. Same on every device. */
export function weeklyBoard(week: number): WeeklyBoard {
  const rng = mulberry32(hashString(`quizzical-weekly:${week}`));
  const tasks = shuffle([...builderCategories()], rng).slice(0, 5);
  const columns = tasks.map((t) =>
    WEEKLY_VALUES.map((value, level) => {
      const options = t.clues.filter((c) => c.level === level);
      const c = options[Math.floor(rng() * options.length)];
      return { categoryName: t.name, clue: c.clue, answer: c.answer, value };
    }),
  );
  const clues = WEEKLY_VALUES.flatMap((_, level) => columns.map((col) => col[level]));
  return { week, categories: tasks.map((t) => t.name), clues };
}

export interface WeeklyAnswer {
  value: number;
  correct: boolean;
}

export interface WeeklyScore {
  points: number;
  speedBonus: number;
  total: number;
}

/**
 * Points = values of the clues answered correctly (multiples of 100).
 * Speed bonus = seconds left / 6, 0–99, only for a board answered to the end
 * (so quitting early can't buy the bonus). Higher points always rank first.
 */
export function weeklyScore(answers: WeeklyAnswer[], msLeft: number, finished: boolean): WeeklyScore {
  const points = answers.reduce((sum, a) => sum + (a.correct ? a.value : 0), 0);
  const speedBonus = finished && points > 0 ? Math.min(99, Math.max(0, Math.floor(msLeft / 1000 / 6))) : 0;
  return { points, speedBonus, total: Math.min(WEEKLY_MAX_SCORE, points + speedBonus) };
}

/** "6 days 4 h", "5 h 12 min", "8 min" until the week turns. */
export function timeLeftLabel(msLeft: number): string {
  const min = Math.max(0, Math.floor(msLeft / 60_000));
  const days = Math.floor(min / 1440);
  const hours = Math.floor((min % 1440) / 60);
  if (days > 0) return `${days} day${days === 1 ? "" : "s"} ${hours} h`;
  if (hours > 0) return `${hours} h ${min % 60} min`;
  return `${min} min`;
}

/** "9:41" for the board clock. */
export function clockLabel(msLeft: number): string {
  const s = Math.max(0, Math.ceil(msLeft / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
