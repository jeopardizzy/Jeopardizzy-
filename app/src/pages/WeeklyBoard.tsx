import { Capacitor } from "@capacitor/core";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useWeekly } from "../store/weeklyStore";
import { WEEKLY_VALUES, clockLabel, timeLeftLabel, weekEndMs } from "../lib/weekly";
import { useMotionSafe } from "../lib/useMotionSafe";
import { displayClue } from "../lib/displayClue";
import SpokenAnswer from "../components/SpokenAnswer";
import HowToPlay from "../components/HowToPlay";
import Toggles from "../components/Toggles";

/** The Weekly Board: intro → play (10-minute clock) → result. */
export default function WeeklyBoard() {
  const phase = useWeekly((s) => s.phase);
  const refresh = useWeekly((s) => s.refresh);
  useEffect(() => refresh(), [refresh]);
  return (
    <main className="stage-bg min-h-dvh px-4 py-8">
      <div className="mx-auto max-w-2xl">
        {phase === "intro" && <Intro />}
        {phase === "play" && <Play />}
        {phase === "result" && <Result />}
      </div>
    </main>
  );
}

const fmt = (n: number) => n.toLocaleString("en-US");

function RankingsButton({ className = "" }: { className?: string }) {
  const platform = useWeekly((s) => s.platform);
  const showBoard = useWeekly((s) => s.showBoard);
  // "native" only where a platform board exists (Game Center); the Android app plays unranked
  if (platform !== "native") {
    return (
      <p className={`text-center text-sm text-mute ${className}`}>
        {Capacitor.isNativePlatform()
          ? "Rankings are on iPhone and iPad for now. Your score is saved on this phone."
          : "Rankings live in the Quizzical Club app for iPhone and iPad."}
      </p>
    );
  }
  return (
    <button
      onClick={() => void showBoard()}
      className={`rounded-xl border border-line px-6 py-3 font-semibold text-ink transition hover:bg-cream ${className}`}
    >
      🏆 See rankings
    </button>
  );
}

function Intro() {
  const week = useWeekly((s) => s.week);
  const board = useWeekly((s) => s.board);
  const ranked = useWeekly((s) => s.ranked);
  const rank = useWeekly((s) => s.rank);
  const start = useWeekly((s) => s.start);
  const reduce = useMotionSafe();
  const done = ranked && ranked.week === week && ranked.score;

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-3xl border border-line bg-surface p-8 shadow-pop sm:p-10"
      aria-labelledby="weekly-title"
    >
      <div className="mb-4 flex justify-end">
        <Toggles />
      </div>
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-sage">
        🏆 New board in {timeLeftLabel(weekEndMs(week) - Date.now())}
      </p>
      <h1 id="weekly-title" className="font-display mb-3 text-3xl text-ink sm:text-4xl">
        Weekly Board
      </h1>
      <p className="mb-4 text-lg leading-relaxed text-mute">
        The same 25 clues for every player this week: five tasks, 100 to 500 points each. You have 10 minutes, and
        whatever time is left becomes a small speed bonus.
      </p>
      <p className="mb-6 text-sm font-semibold text-ink">This week: {board.categories.join(" · ")}</p>

      {done ? (
        <div className="mb-4 rounded-2xl bg-sage-soft px-5 py-4 text-center" data-testid="weekly-your-score">
          <p className="text-sm font-bold uppercase tracking-wider text-sage-deep">Your ranked score</p>
          <p className="font-display text-4xl text-sage-deep">{fmt(ranked.score!.total)}</p>
          {rank !== null && <p className="text-sm font-semibold text-ink">Rank {fmt(rank)} this week</p>}
        </div>
      ) : (
        <>
          <button
            onClick={() => start("ranked")}
            className="font-display mb-2 w-full rounded-2xl bg-sage px-8 py-5 text-2xl text-white shadow-card transition hover:bg-sage-deep active:scale-[0.98]"
          >
            Play your ranked try →
          </button>
          <p className="mb-4 text-center text-xs text-mute">
            One ranked try a week. Leaving the board ends it with what you’ve answered.
          </p>
        </>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        {done && (
          <button
            onClick={() => start("practice")}
            className="flex-1 rounded-xl border border-line px-6 py-3 font-semibold text-ink transition hover:bg-cream"
          >
            Practice this board
          </button>
        )}
        <RankingsButton className="flex-1" />
      </div>
    </motion.section>
  );
}

function Clock() {
  const deadline = useWeekly((s) => s.deadline);
  const timeUp = useWeekly((s) => s.timeUp);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);
  const left = deadline - now;
  useEffect(() => {
    if (left <= 0) timeUp();
  }, [left, timeUp]);
  return (
    <span
      role="timer"
      aria-label="Time left"
      className={`font-display tabular-nums text-2xl ${left < 60_000 ? "text-coral" : "text-ink"}`}
    >
      {clockLabel(left)}
    </span>
  );
}

function Play() {
  const board = useWeekly((s) => s.board);
  const index = useWeekly((s) => s.index);
  const mode = useWeekly((s) => s.mode);
  const answers = useWeekly((s) => s.answers);
  const feedback = useWeekly((s) => s.feedback);
  const answer = useWeekly((s) => s.answer);
  const next = useWeekly((s) => s.next);
  const leave = useWeekly((s) => s.leave);
  const [text, setText] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const q = board.clues[index];
  const points = answers.reduce((sum, a) => sum + (a.correct ? a.value : 0), 0);

  useEffect(() => {
    const id = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [index]);

  if (!q) return null;
  const others = board.clues.filter((_, i) => i !== index).map((c) => c.answer);

  return (
    <div className="pt-2">
      <div className="mb-4 flex items-center justify-between gap-3">
        {confirmLeave ? (
          <div className="flex items-center gap-2 text-sm" role="alert">
            <span className="text-ink">{mode === "ranked" ? "End your ranked try here?" : "Stop practising?"}</span>
            <button onClick={leave} className="rounded-lg bg-coral px-3 py-1.5 font-semibold text-white">
              Leave
            </button>
            <button onClick={() => setConfirmLeave(false)} className="rounded-lg border border-line px-3 py-1.5 font-semibold text-ink">
              Keep playing
            </button>
          </div>
        ) : (
          <button
            onClick={() => setConfirmLeave(true)}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-mute shadow-card transition hover:text-ink"
          >
            ← Leave
          </button>
        )}
        <Clock />
      </div>

      <div className="mb-2 flex items-center justify-between text-sm font-bold text-mute">
        <span>
          {mode === "ranked" ? "Ranked try" : "Practice"} · clue {index + 1} of {board.clues.length}
        </span>
        <span data-testid="weekly-points">{fmt(points)} points</span>
      </div>
      <div className="mb-6 grid grid-cols-5 gap-1" aria-hidden>
        {WEEKLY_VALUES.map((v, level) => {
          const doneHere = answers.filter((a) => a.value === v).length;
          return (
            <div key={v} className={`rounded-md py-1 text-center text-xs font-bold ${Math.floor(index / 5) === level ? "bg-butter text-ink" : doneHere === 5 ? "bg-sage-soft text-sage-deep" : "bg-line text-mute"}`}>
              {v}
            </div>
          );
        })}
      </div>

      <div className="rounded-3xl border border-line bg-surface p-6 shadow-pop sm:p-10">
        <p className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-sage">
          {q.categoryName} · {q.value}
        </p>
        <p className="mb-4 text-xl font-semibold leading-relaxed text-ink sm:text-2xl">{displayClue(q.clue)}</p>
        <HowToPlay key={index} category={q.categoryName} clue={q.clue} />

        {!feedback ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) answer(text);
            }}
            className="flex flex-col gap-3"
          >
            <label htmlFor="weekly-answer" className="sr-only">
              Your answer
            </label>
            <input
              id="weekly-answer"
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type your answer…"
              autoComplete="off"
              className="w-full rounded-xl border border-line bg-cream px-4 py-3 text-lg text-ink placeholder:text-mute/60"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="font-display rounded-xl bg-sage px-6 py-3 text-lg text-white transition enabled:hover:bg-sage-deep enabled:active:scale-[0.98] disabled:opacity-40"
            >
              Check
            </button>
            <SpokenAnswer
              answer={q.answer}
              others={others}
              onHeard={(heard) => {
                setText(heard);
                answer(heard);
              }}
              onType={() => inputRef.current?.focus()}
            />
          </form>
        ) : (
          <div className="text-center" role="status">
            {feedback.correct ? (
              <p className="font-display mb-2 text-3xl text-sage">Correct! +{q.value}</p>
            ) : (
              <p className="font-display mb-2 text-3xl text-coral">Not quite</p>
            )}
            <p className="mb-6 text-lg text-ink">
              The answer is <strong className="text-butter-deep">{feedback.answer}</strong>
            </p>
            <button
              onClick={() => {
                setText("");
                next();
              }}
              autoFocus
              className="font-display rounded-xl bg-butter px-10 py-3 text-lg text-ink transition hover:brightness-105 active:scale-[0.98]"
            >
              {index + 1 < board.clues.length ? "Next clue" : "See your score"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Result() {
  const mode = useWeekly((s) => s.mode);
  const ranked = useWeekly((s) => s.ranked);
  const practice = useWeekly((s) => s.practice);
  const rank = useWeekly((s) => s.rank);
  const platform = useWeekly((s) => s.platform);
  const answers = useWeekly((s) => s.answers);
  const board = useWeekly((s) => s.board);
  const start = useWeekly((s) => s.start);
  const backToIntro = useWeekly((s) => s.backToIntro);
  const navigate = useNavigate();
  const reduce = useMotionSafe();
  const score = mode === "ranked" ? ranked?.score : practice;
  if (!score) return null;
  const right = answers.filter((a) => a.correct).length;

  return (
    <motion.div initial={reduce ? false : { opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="pt-2">
      <div className="mb-6 rounded-3xl border border-line bg-surface p-8 text-center shadow-pop">
        <p className="mb-1 text-sm font-bold uppercase tracking-wider text-sage">
          {mode === "ranked" ? "Your ranked score" : "Practice score (not ranked)"}
        </p>
        <div className="font-display my-2 text-7xl text-sage-deep" data-testid="weekly-total">
          {fmt(score.total)}
        </div>
        <p className="mb-1 text-lg font-semibold text-ink">
          {fmt(score.points)} points + {score.speedBonus} speed bonus
        </p>
        <p className="mb-4 text-sm text-mute">
          {right} of {board.clues.length} right
        </p>
        {mode === "ranked" && platform === "native" && (
          <p className="mb-4 text-sm font-semibold text-ink" data-testid="weekly-rank">
            {rank !== null ? `Rank ${fmt(rank)} this week` : ranked?.posted ? "Posted to this week’s rankings" : "Sign in to Game Center or Play Games to post it"}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <RankingsButton className="flex-1" />
          <button
            onClick={() => start("practice")}
            className="flex-1 rounded-xl border border-line px-6 py-3 font-semibold text-ink transition hover:bg-cream"
          >
            Practice this board
          </button>
          <button
            onClick={() => {
              backToIntro();
              navigate("/");
            }}
            className="flex-1 rounded-xl border border-line px-6 py-3 font-semibold text-ink transition hover:bg-cream"
          >
            Home
          </button>
        </div>
      </div>

      <h2 className="font-display mb-3 text-lg text-ink">Review</h2>
      <div className="space-y-2">
        {answers.map((a, i) => {
          const q = board.clues[i];
          return (
            <div
              key={i}
              className={`rounded-xl border px-4 py-3 text-sm shadow-card ${a.correct ? "border-sage/30 bg-sage-soft" : "border-coral/30 bg-surface"}`}
            >
              <p className="text-ink">
                <strong>{q.value}</strong> · {displayClue(q.clue)}
              </p>
              <p className="mt-1 text-mute">
                {a.correct ? "✓" : `✗ you said “${a.given}” ·`} answer: <strong className="text-butter-deep">{q.answer}</strong>
              </p>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
