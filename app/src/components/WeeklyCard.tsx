import { useNavigate } from "react-router-dom";
import { useWeekly } from "../store/weeklyStore";
import { timeLeftLabel, weekEndMs } from "../lib/weekly";

/** Home: this week's board, the time left, and the player's ranked score once played. */
export default function WeeklyCard() {
  const navigate = useNavigate();
  const week = useWeekly((s) => s.week);
  const ranked = useWeekly((s) => s.ranked);
  const rank = useWeekly((s) => s.rank);
  const thisWeek = ranked && ranked.week === week ? ranked : null;
  const label = thisWeek?.score
    ? `Your score: ${thisWeek.score.total.toLocaleString("en-US")}${rank !== null ? ` · rank ${rank.toLocaleString("en-US")}` : ""}`
    : thisWeek
      ? "Your ranked try is running"
      : "Play your ranked try";

  return (
    <button
      onClick={() => navigate("/weekly")}
      className="mt-6 flex w-full max-w-2xl flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl border-2 border-butter bg-surface p-5 text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-pop"
    >
      <span className="text-4xl" aria-hidden>
        🏆
      </span>
      <span className="min-w-0 flex-1 basis-48">
        <span className="font-display block text-xl text-ink">Weekly Board</span>
        <span className="block text-sm text-mute">
          Same 25 clues for everyone · new board in {timeLeftLabel(weekEndMs(week) - Date.now())}
        </span>
      </span>
      <span className="w-full rounded-full bg-butter-soft px-3 py-1.5 text-center text-sm font-bold text-ink sm:w-auto">{label}</span>
    </button>
  );
}
