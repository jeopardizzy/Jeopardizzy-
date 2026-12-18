import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};

import {
  WEEK_ANCHOR_MS,
  WEEK_MS,
  WEEKLY_CLOCK_MS,
  WEEKLY_MAX_SCORE,
  clockLabel,
  timeLeftLabel,
  weekOf,
  weekStartMs,
  weeklyBoard,
  weeklyScore,
} from "../../src/lib/weekly";
import { WEEKLY_KEY, useWeekly, type RankedRecord } from "../../src/store/weeklyStore";
import type { LeaderboardAdapter } from "../../src/lib/leaderboard";

describe("week boundary: Sunday 07:00 UTC", () => {
  it("week 0 starts Sunday January 4, 2026, 07:00 UTC", () => {
    expect(new Date(WEEK_ANCHOR_MS).toISOString()).toBe("2026-01-04T07:00:00.000Z");
    expect(new Date(WEEK_ANCHOR_MS).getUTCDay()).toBe(0);
  });

  it("turns exactly at 07:00 UTC on a Sunday, not a minute earlier", () => {
    const sunday = Date.UTC(2026, 10, 29, 7, 0, 0); // Sunday, November 29, 2026
    expect(new Date(sunday).getUTCDay()).toBe(0);
    expect(weekOf(sunday) - weekOf(sunday - 60_000)).toBe(1);
    expect(weekOf(sunday + WEEK_MS - 60_000)).toBe(weekOf(sunday));
    expect(weekStartMs(weekOf(sunday))).toBe(sunday);
  });
});

describe("weeklyBoard", () => {
  it("is the same board on every device in a week", () => {
    expect(weeklyBoard(47)).toEqual(weeklyBoard(47));
  });

  it("changes the next week", () => {
    expect(weeklyBoard(48).clues).not.toEqual(weeklyBoard(47).clues);
  });

  it("has 5 tasks and 25 clues, every 100 before every 200 … every 500", () => {
    for (const w of [0, 1, 47, 100, 520]) {
      const b = weeklyBoard(w);
      expect(new Set(b.categories).size).toBe(5);
      expect(b.clues).toHaveLength(25);
      expect(b.clues.map((c) => c.value)).toEqual([100, 200, 300, 400, 500].flatMap((v) => Array(5).fill(v)));
      for (const name of b.categories) expect(b.clues.filter((c) => c.categoryName === name)).toHaveLength(5);
      expect(b.clues.every((c) => c.clue && c.answer)).toBe(true);
    }
  });
});

describe("weeklyScore", () => {
  const all = (correct: boolean) => [100, 200, 300, 400, 500].flatMap((value) => Array(5).fill({ value, correct }));

  it("points are the values answered right; the speed bonus is seconds left / 6", () => {
    const answers = all(true).map((a, i) => ({ ...a, correct: i !== 24 })); // one 500 missed
    expect(weeklyScore(answers, 222_000, true)).toEqual({ points: 7_000, speedBonus: 37, total: 7_037 });
  });

  it("caps the bonus at 99 and the total at the store limit", () => {
    expect(weeklyScore(all(true), WEEKLY_CLOCK_MS, true)).toEqual({ points: 7_500, speedBonus: 99, total: WEEKLY_MAX_SCORE });
  });

  it("no bonus for a board left unfinished or with nothing right", () => {
    expect(weeklyScore([{ value: 100, correct: true }], 500_000, false).speedBonus).toBe(0);
    expect(weeklyScore(all(false), 500_000, true)).toEqual({ points: 0, speedBonus: 0, total: 0 });
  });

  it("more points always beat more speed", () => {
    const slowBetter = weeklyScore([{ value: 100, correct: true }, { value: 100, correct: true }], 0, true).total;
    const fastWorse = weeklyScore([{ value: 100, correct: true }], WEEKLY_CLOCK_MS, true).total;
    expect(slowBetter).toBeGreaterThan(fastWorse);
  });
});

describe("labels", () => {
  it("clock and time left", () => {
    expect(clockLabel(WEEKLY_CLOCK_MS)).toBe("10:00");
    expect(clockLabel(61_500)).toBe("1:02");
    expect(timeLeftLabel(6 * 86_400_000 + 4 * 3_600_000)).toBe("6 days 4 h");
    expect(timeLeftLabel(5 * 3_600_000 + 12 * 60_000)).toBe("5 h 12 min");
    expect(timeLeftLabel(8 * 60_000)).toBe("8 min");
  });
});

describe("Weekly store: one ranked try a week", () => {
  const NOW = Date.UTC(2026, 10, 30, 12, 0, 0); // Monday of a week
  const WEEK = weekOf(NOW);

  function fake(over: Partial<LeaderboardAdapter> = {}): LeaderboardAdapter & { submit: ReturnType<typeof vi.fn> } {
    const submit = vi.fn(async () => true);
    return { kind: "native", signIn: async () => true, submit, show: async () => {}, myRank: async () => 12, ...over } as never;
  }

  /** answer every clue: right when `right(i)` */
  function play(right: (i: number) => boolean) {
    const s = useWeekly.getState();
    for (let i = 0; i < 25; i++) {
      const q = useWeekly.getState().board.clues[i];
      useWeekly.getState().answer(right(i) ? q.answer : "zzzz");
      useWeekly.getState().next();
    }
    return s;
  }

  beforeEach(() => {
    mem.clear();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    useWeekly.setState({ ranked: null, phase: "intro", practice: null, rank: null, week: WEEK, board: weeklyBoard(WEEK) });
  });
  afterEach(() => vi.useRealTimers());

  it("posts the ranked try with its week, then shows the rank", async () => {
    const a = fake();
    await useWeekly.getState().init(a);
    useWeekly.getState().start("ranked");
    vi.setSystemTime(NOW + 4 * 60_000); // 6 minutes left → bonus 60
    play(() => true);
    await vi.waitFor(() => expect(useWeekly.getState().rank).toBe(12));
    expect(a.submit).toHaveBeenCalledWith(7_560, WEEK);
    expect(useWeekly.getState().ranked).toMatchObject({ week: WEEK, posted: true, score: { total: 7_560 } });
  });

  it("a second ranked start the same week does nothing; practice is never posted", async () => {
    const a = fake();
    await useWeekly.getState().init(a);
    useWeekly.getState().start("ranked");
    play(() => false);
    a.submit.mockClear();
    useWeekly.getState().start("ranked");
    expect(useWeekly.getState().phase).toBe("result");
    useWeekly.getState().start("practice");
    play(() => true);
    expect(useWeekly.getState().practice?.points).toBe(7_500);
    expect(a.submit).not.toHaveBeenCalled();
    expect(useWeekly.getState().ranked?.score?.points).toBe(0);
  });

  it("leaving mid-board ends the ranked try and posts what was answered, no bonus", async () => {
    const a = fake();
    await useWeekly.getState().init(a);
    useWeekly.getState().start("ranked");
    const q = useWeekly.getState().board.clues[0];
    useWeekly.getState().answer(q.answer);
    useWeekly.getState().leave();
    await vi.waitFor(() => expect(a.submit).toHaveBeenCalledWith(100, WEEK));
    useWeekly.getState().start("ranked");
    expect(useWeekly.getState().mode).toBe("ranked");
    expect(useWeekly.getState().phase).toBe("result");
  });

  it("an app closed mid-board resumes while the clock runs, and ends once it has run out", async () => {
    const r: RankedRecord = { week: WEEK, startedAt: NOW - 60_000, answers: [{ value: 100, given: "x", correct: false }] };
    mem.set(WEEKLY_KEY, JSON.stringify(r));
    useWeekly.setState({ ranked: r });
    await useWeekly.getState().init(fake());
    expect(useWeekly.getState()).toMatchObject({ phase: "play", mode: "ranked", index: 1 });

    useWeekly.setState({ phase: "intro" });
    vi.setSystemTime(NOW + WEEKLY_CLOCK_MS);
    useWeekly.getState().refresh();
    expect(useWeekly.getState().ranked?.score).toEqual({ points: 0, speedBonus: 0, total: 0 });
  });

  it("signed out: kept, then posted at the next sign-in that week", async () => {
    const a = fake({ submit: vi.fn(async () => false) as never });
    await useWeekly.getState().init(a);
    useWeekly.getState().start("ranked");
    play((i) => i === 0);
    await vi.waitFor(() => expect(a.submit).toHaveBeenCalled());
    expect(useWeekly.getState().ranked?.posted).toBe(false);

    const later = fake();
    await useWeekly.getState().init(later);
    expect(later.submit).toHaveBeenCalledWith(199, WEEK); // 100 + full-clock bonus
    expect(useWeekly.getState().ranked?.posted).toBe(true);
  });

  it("a score from last week is never posted, and the new week offers a new ranked try", async () => {
    const r: RankedRecord = { week: WEEK - 1, startedAt: NOW - WEEK_MS, answers: [], score: { points: 300, speedBonus: 0, total: 300 }, posted: false };
    mem.set(WEEKLY_KEY, JSON.stringify(r));
    useWeekly.setState({ ranked: r });
    const a = fake();
    await useWeekly.getState().init(a);
    expect(a.submit).not.toHaveBeenCalled();
    useWeekly.getState().start("ranked");
    expect(useWeekly.getState().ranked).toMatchObject({ week: WEEK, answers: [] });
  });

  it("time up on a ranked try scores what was answered", async () => {
    await useWeekly.getState().init(fake());
    useWeekly.getState().start("ranked");
    const q = useWeekly.getState().board.clues[0];
    useWeekly.getState().answer(q.answer);
    useWeekly.getState().next();
    useWeekly.getState().timeUp();
    expect(useWeekly.getState().ranked?.score).toEqual({ points: 100, speedBonus: 0, total: 100 });
    expect(useWeekly.getState().phase).toBe("result");
  });
});
