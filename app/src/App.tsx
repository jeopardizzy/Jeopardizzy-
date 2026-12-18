import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import type { ReactNode } from "react";
import Home from "./pages/Home";
import Sets from "./pages/Sets";
import TeamSetup from "./pages/TeamSetup";
import TeamGame from "./pages/TeamGame";
import Workbook from "./pages/Workbook";
import Guides from "./pages/Guides";
import Sidebar from "./components/Sidebar";
import UnlockSheet from "./components/UnlockSheet";
import { unlockAudio } from "./audio/sound";
import { loadVoice, unlockVoice } from "./audio/voice";
import { platformAdapter } from "./lib/purchases";
import { useEntitlement } from "./store/entitlementStore";
import PartyJoin from "./pages/PartyJoin";
import BoardBuilder from "./pages/BoardBuilder";
import WeeklyBoard from "./pages/WeeklyBoard";
import History from "./pages/History";
import { useWeekly } from "./store/weeklyStore";
import { leaderboardAdapter } from "./lib/leaderboard";
import { weekStartMs } from "./lib/weekly";
import AppLinks from "./party/AppLinks";

/** Shell with the permanent sidebar — hidden during an active team game. */
function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const inGame = pathname === "/game";
  return (
    <div className="min-h-dvh">
      {!inGame && <Sidebar />}
      {/* clear the sidebar on desktop and the bottom bar on mobile */}
      <div className={inGame ? "" : "pb-20 lg:pb-0 lg:pl-60"}>{children}</div>
      <UnlockSheet />
    </div>
  );
}

export default function App() {
  // Ask the store once per launch whether Full Club is owned.
  useEffect(() => {
    void useEntitlement.getState().init(platformAdapter());
    // Weekly Board: quiet leaderboard sign-in, post any score still waiting
    void useWeekly.getState().init(leaderboardAdapter(weekStartMs));
    // coming back to the app: the week may have turned or a ranked try's clock run out
    const onVisible = () => document.visibilityState === "visible" && useWeekly.getState().refresh();
    document.addEventListener("visibilitychange", onVisible);
    // quizmaster voice manifest, so the first tile can speak without waiting
    void loadVoice();
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  // Browsers require a user gesture before audio can start.
  useEffect(() => {
    const unlock = () => {
      unlockAudio();
      unlockVoice();
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  return (
    <HashRouter>
      <AppLinks />
      <AppShell>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/sets" element={<Sets />} />
          <Route path="/setup" element={<TeamSetup />} />
          <Route path="/game" element={<TeamGame />} />
          <Route path="/workbook" element={<Workbook />} />
          <Route path="/guides" element={<Guides />} />
          <Route path="/join/:code/:key" element={<PartyJoin />} />
          <Route path="/build" element={<BoardBuilder />} />
          <Route path="/weekly" element={<WeeklyBoard />} />
          <Route path="/history" element={<History />} />
          <Route path="/history/:country" element={<History />} />
          <Route path="/history/:country/:view" element={<History />} />
          <Route path="/history/:country/:view/:sub" element={<History />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </HashRouter>
  );
}
