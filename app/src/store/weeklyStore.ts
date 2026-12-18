import { create } from "zustand";
import { isCorrect } from "../lib/answerMatch";
import type { LeaderboardAdapter } from "../lib/leaderboard";
import {
  WEEKLY_CLOCK_MS,
  weekOf,
  weeklyBoard,
  weeklyScore,
  type WeeklyBoard,
  type WeeklyScore,
} from "../lib/weekly";
import { sfx } from "../audio/sound";

/**
 * The Weekly Board: one ranked try per week, then practice.
 *
 * - The ranked try is saved after every answer, so an app that is closed
 *   mid-board picks up where it left off while the clock (wall time) runs on.
 *   Leaving it or running out of time ends it with what was answered.
 * - Only the ranked try is posted; practice never is. A score that could not
 *   be posted (signed out, offline) is posted later, but only within its week.
 * - Device-enforced, like Gladius's weekly gauntlet: a reinstall allows
 *   another try, which v1 accepts.
 * Not part of progress backups: a restored backup must not grant a new try.
 */
export const WEEKLY_KEY = "quizzical-club:weekly:v1";

export interface WeeklyAnswerRecord {
  value: number;
  given: string;
  correct: boolean;
}

export interface RankedRecord {
  week: number;
  startedAt: number;
  answers: WeeklyAnswerRecord[];
  /** set when the try ended: the score that counts */
  score?: WeeklyScore;
  posted?: boolean;
}

export type WeeklyPhase = "intro" | "play" | "result";
export type WeeklyMode = "ranked" | "practice";

interface WeeklyState {
  /** the week the screen shows; moves on when the week turns */
  week: number;
  board: WeeklyBoard;
  ranked: RankedRecord | null;
  phase: WeeklyPhase;
  mode: WeeklyMode;
  index: number;
  answers: WeeklyAnswerRecord[];
  feedback: { correct: boolean; answer: string } | null;
  deadline: number;
  /** last practice result (not saved) */
  practice: WeeklyScore | null;
  platform: "native" | "web" | null;
  signedIn: boolean;
  rank: number | null;

  init: (a: LeaderboardAdapter) => Promise<void>;
  /** week turned or the app came back: refresh the week and resume or finish a ranked try */
  refresh: () => void;
  start: (mode: WeeklyMode) => void;
  answer: (text: string) => void;
  next: () => void;
  /** clock ran out */
  timeUp: () => void;
  /** leave the board: a ranked try ends with what was answered */
  leave: () => void;
  backToIntro: () => void;
  showBoard: () => Promise<void>;
}

function load(): RankedRecord | null {
  try {
    const raw = globalThis.localStorage?.getItem(WEEKLY_KEY);
    const r = raw ? JSON.parse(raw) : null;
    return r && Number.isFinite(r.week) && Number.isFinite(r.startedAt) && Array.isArray(r.answers) ? r : null;
  } catch {
    return null;
  }
}

function save(r: RankedRecord): void {
  try {
    globalThis.localStorage?.setItem(WEEKLY_KEY, JSON.stringify(r));
  } catch {
    /* storage blocked: the try still counts this session */
  }
}

let adapter: LeaderboardAdapter | null = null;

export const useWeekly = create<WeeklyState>((set, get) => {
  const now = () => Date.now();

  /** end the ranked try, score it and try to post it */
  const finishRanked = (finished: boolean, msLeft: number) => {
    const r = get().ranked;
    if (!r || r.score) return;
    const done: RankedRecord = { ...r, score: weeklyScore(r.answers, msLeft, finished), posted: false };
    save(done);
    set({ ranked: done });
    void post();
  };

  /** post the ranked score if it's unposted and still this week's */
  const post = async () => {
    const r = get().ranked;
    if (!adapter || !r?.score || r.posted || r.week !== weekOf(now())) return;
    try {
      const ok = await adapter.submit(r.score.total, r.week);
      if (!ok) return;
      const posted = { ...r, posted: true };
      save(posted);
      set({ ranked: posted });
      await loadRank();
    } catch {
      /* offline or signed out: tried again at the next sign-in or return to the app */
    }
  };

  const loadRank = async () => {
    const r = get().ranked;
    if (!adapter || !r?.posted || r.week !== get().week) return;
    try {
      set({ rank: await adapter.myRank(r.week) });
    } catch {
      /* no rank: the result shows the score alone */
    }
  };

  const week0 = weekOf(now());
  return {
    week: week0,
    board: weeklyBoard(week0),
    ranked: load(),
    phase: "intro",
    mode: "ranked",
    index: 0,
    answers: [],
    feedback: null,
    deadline: 0,
    practice: null,
    platform: null,
    signedIn: false,
    rank: null,

    init: async (a) => {
      adapter = a;
      set({ platform: a.kind });
      get().refresh();
      try {
        const signedIn = await a.signIn();
        set({ signedIn });
        if (signedIn) {
          await post();
          await loadRank();
        }
      } catch {
        /* no sign-in: play goes on, posting waits */
      }
    },

    refresh: () => {
      const s = get();
      const w = weekOf(now());
      if (w !== s.week) set({ week: w, board: weeklyBoard(w), rank: null, ...(s.phase !== "play" ? { phase: "intro" } : {}) });
      const r = get().ranked;
      // an unfinished ranked try: resume it if its clock still runs, otherwise end it
      if (r && !r.score) {
        const deadline = r.startedAt + WEEKLY_CLOCK_MS;
        const board = weeklyBoard(r.week);
        if (now() >= deadline || r.answers.length >= board.clues.length) {
          finishRanked(r.answers.length >= board.clues.length, Math.max(0, deadline - now()));
        } else if (get().phase !== "play") {
          set({ phase: "play", mode: "ranked", board, index: r.answers.length, answers: r.answers, feedback: null, deadline });
        }
      }
      void post();
    },

    start: (mode) => {
      const s = get();
      const w = weekOf(now());
      const board = w === s.week ? s.board : weeklyBoard(w);
      if (mode === "ranked") {
        if (s.ranked && s.ranked.week === w) return; // one ranked try a week
        const r: RankedRecord = { week: w, startedAt: now(), answers: [] };
        save(r);
        set({ ranked: r, rank: null });
      }
      set({
        week: w,
        board,
        phase: "play",
        mode,
        index: 0,
        answers: [],
        feedback: null,
        deadline: now() + WEEKLY_CLOCK_MS,
        practice: mode === "practice" ? null : s.practice,
      });
    },

    answer: (text) => {
      const s = get();
      const q = s.board.clues[s.index];
      if (!q || s.feedback || s.phase !== "play") return;
      const correct = isCorrect(text, q.answer);
      if (correct) sfx.ding();
      const answers = [...s.answers, { value: q.value, given: text, correct }];
      set({ answers, feedback: { correct, answer: q.answer } });
      if (s.mode === "ranked" && s.ranked && !s.ranked.score) {
        const r = { ...s.ranked, answers };
        save(r);
        set({ ranked: r });
      }
    },

    next: () => {
      const s = get();
      if (!s.feedback) return;
      if (s.index + 1 < s.board.clues.length) return set({ index: s.index + 1, feedback: null });
      const msLeft = Math.max(0, s.deadline - now());
      if (s.mode === "ranked") finishRanked(true, msLeft);
      else set({ practice: weeklyScore(s.answers, msLeft, true) });
      set({ phase: "result", feedback: null });
    },

    timeUp: () => {
      const s = get();
      if (s.phase !== "play") return;
      if (s.mode === "ranked") finishRanked(false, 0);
      else set({ practice: weeklyScore(s.answers, 0, false) });
      set({ phase: "result", feedback: null });
    },

    leave: () => {
      const s = get();
      if (s.phase === "play") {
        if (s.mode === "ranked") finishRanked(false, 0);
        else set({ practice: weeklyScore(s.answers, 0, false) });
      }
      set({ phase: "result", feedback: null });
    },

    backToIntro: () => set({ phase: "intro", feedback: null }),

    showBoard: async () => {
      if (!adapter) return;
      try {
        if (!get().signedIn) set({ signedIn: await adapter.signIn(true) });
        if (get().signedIn) {
          await post();
          await adapter.show();
        }
      } catch {
        /* platform UI unavailable */
      }
    },
  };
});
