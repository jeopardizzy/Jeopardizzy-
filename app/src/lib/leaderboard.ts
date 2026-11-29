import { Capacitor, registerPlugin } from "@capacitor/core";

/**
 * Thin layer over the platform leaderboard: Game Center on iPhone and iPad. The weekly store talks only to this interface,
 * so tests swap in a fake and the website gets a stub that ranks nothing.
 * No server of ours: scores and nicknames go to Apple only.
 */
export interface LeaderboardAdapter {
  readonly kind: "native" | "web";
  /** quiet sign-in at launch; interactive shows the platform's sign-in sheet (when the player asks) */
  signIn(interactive?: boolean): Promise<boolean>;
  /** post a score for the given week; false when it could not be posted (signed out, wrong period) */
  submit(score: number, week: number): Promise<boolean>;
  /** the platform's own leaderboard screen */
  show(): Promise<void>;
  /** this player's rank on this week's board, when the platform says */
  myRank(week: number): Promise<number | null>;
}

/**
 * The native plugin: app/ios/App/App/LeaderboardPlugin.swift (Game Center). Android has none in v1
 * (Play Families policy, docs/leaderboard-plan.md §7), so the Android app plays unranked.
 */
interface LeaderboardPlugin {
  signIn(o: { interactive: boolean }): Promise<{ signedIn: boolean }>;
  submit(o: { score: number; week: number; weekStartMs: number }): Promise<{ posted: boolean }>;
  show(): Promise<void>;
  myRank(o: { week: number; weekStartMs: number }): Promise<{ rank: number | null }>;
}

const Native = registerPlugin<LeaderboardPlugin>("Leaderboard");

export function nativeAdapter(weekStartMs: (week: number) => number): LeaderboardAdapter {
  return {
    kind: "native",
    signIn: async (interactive = false) => (await Native.signIn({ interactive })).signedIn,
    submit: async (score, week) => (await Native.submit({ score, week, weekStartMs: weekStartMs(week) })).posted,
    show: () => Native.show(),
    myRank: async (week) => (await Native.myRank({ week, weekStartMs: weekStartMs(week) })).rank,
  };
}

/** The website plays the Weekly Board unranked: rankings live in the apps. */
export const webAdapter: LeaderboardAdapter = {
  kind: "web",
  signIn: async () => false,
  submit: async () => false,
  show: async () => {},
  myRank: async () => null,
};

export function leaderboardAdapter(weekStartMs: (week: number) => number): LeaderboardAdapter {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("Leaderboard") ? nativeAdapter(weekStartMs) : webAdapter;
}
