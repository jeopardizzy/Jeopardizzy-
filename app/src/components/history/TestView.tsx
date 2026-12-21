import { useMemo, useState } from "react";
import type { HistoryBundle } from "../../lib/history/data";
import { indexesIn } from "../../lib/history/periods";
import { shuffle } from "../../lib/random";
import type { Period } from "../../lib/history/types";
import { useHistory } from "../../store/historyStore";
import { sfx } from "../../audio/sound";
import { Card, Pill } from "./ui";

/** Test yourself: a multiple-choice quiz on the period, and critical-thinking prompts. */
export default function TestView({ b, period, tab, setTab }: { b: HistoryBundle; period: Period; tab: "quiz" | "prompts"; setTab: (t: "quiz" | "prompts") => void }) {
  return (
    <div>
      <h2 className="font-display mb-1 text-2xl text-ink">Test yourself</h2>
      <p className="mb-4 text-mute">Check what you remember with a quiz, then draft longer answers.</p>
      <div className="mb-5 flex gap-2">
        <Pill on={tab === "quiz"} onClick={() => setTab("quiz")}>
          Multiple-choice quiz
        </Pill>
        <Pill on={tab === "prompts"} onClick={() => setTab("prompts")}>
          Critical thinking
        </Pill>
      </div>
      {tab === "quiz" ? <Quiz key={`${b.country}-${period}`} b={b} period={period} /> : <Prompts b={b} period={period} />}
    </div>
  );
}

interface QuizState {
  ids: number[];
  pos: number;
  picked: number | null;
  right: Record<number, boolean>;
  done: boolean;
}

const start = (ids: number[]): QuizState => ({ ids, pos: 0, picked: null, right: {}, done: false });

function Quiz({ b, period }: { b: HistoryBundle; period: Period }) {
  const d = b.data;
  const all = useMemo(() => indexesIn(d, "q", d.QS.length, period), [d, period]);
  const best = useHistory((s) => s.progress[b.country].quizBest[period]);
  const record = useHistory((s) => s.recordQuiz);
  const [z, setZ] = useState<QuizState>(() => start(all));
  // answer order per question, shuffled once per run of the quiz
  const orders = useMemo(() => new Map(z.ids.map((i) => [i, shuffle([0, 1, 2, 3], Math.random)])), [z.ids]);

  if (!all.length) return <Card>No questions in this period.</Card>;

  if (z.done) {
    const ok = Object.values(z.right).filter(Boolean).length;
    const missed = z.ids.filter((i) => !z.right[i]);
    return (
      <Card className="text-center">
        <p className="font-display text-6xl text-sage-deep" data-testid="history-quiz-score">
          {ok} / {z.ids.length}
        </p>
        <p className="mb-4 text-mute">
          {Math.round((ok / z.ids.length) * 100)}% correct
          {best != null && ` · Best full quiz: ${best} / ${all.length}`}
        </p>
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          {missed.length > 0 && (
            <button onClick={() => setZ(start(missed))} className="rounded-xl bg-sage px-5 py-3 font-semibold text-white">
              Retake the {missed.length} missed
            </button>
          )}
          <button onClick={() => setZ(start(all))} className="rounded-xl border border-line px-5 py-3 font-semibold text-ink">
            Start the full quiz again
          </button>
        </div>
        <ul className="space-y-1 text-left text-sm">
          {z.ids.map((i) => (
            <li key={i} className="flex gap-2">
              <span>{z.right[i] ? "✓" : "✗"}</span>
              <span>
                {d.QS[i][0]} <b>{d.QS[i][1]}</b>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    );
  }

  const qi = z.ids[z.pos];
  const q = d.QS[qi];
  const order = orders.get(qi) ?? [0, 1, 2, 3];
  const answered = z.picked != null;
  const score = Object.values(z.right).filter(Boolean).length;

  const pick = (k: number) => {
    if (answered) return;
    if (k === 0) sfx.ding();
    setZ({ ...z, picked: k, right: { ...z.right, [qi]: k === 0 } });
  };
  const next = () => {
    const pos = z.pos + 1;
    if (pos < z.ids.length) return setZ({ ...z, pos, picked: null });
    if (z.ids.length === all.length) record(b.country, period, Object.values(z.right).filter(Boolean).length);
    setZ({ ...z, done: true, picked: null });
  };

  return (
    <Card>
      <div className="mb-2 flex justify-between text-sm text-mute">
        <span>
          Question <b className="text-ink">{z.pos + 1}</b> of {z.ids.length}
        </span>
        <span>
          Score <b className="text-ink">{score}</b>
        </span>
      </div>
      <div className="mb-5 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full bg-sage" style={{ width: `${(z.pos / z.ids.length) * 100}%` }} />
      </div>
      <h3 className="mb-4 text-lg font-semibold text-ink">{q[0]}</h3>
      <div className="flex flex-col gap-2">
        {order.map((k) => (
          <button
            key={k}
            onClick={() => pick(k)}
            disabled={answered}
            className={`rounded-xl border px-4 py-3 text-left transition ${
              answered && k === 0
                ? "border-sage bg-sage-soft text-sage-deep"
                : answered && k === z.picked
                  ? "border-coral bg-coral/10 text-ink"
                  : "border-line bg-surface text-ink enabled:hover:bg-cream"
            }`}
          >
            {q[k + 1]}
          </button>
        ))}
      </div>
      {answered && (
        <div role="status" className="mt-4">
          <p className="mb-4 rounded-xl bg-butter-soft px-4 py-3 text-sm text-ink">
            <b>{z.picked === 0 ? "Correct." : `Not quite. The answer is ${q[1]}.`}</b> {q[5]}
          </p>
          <button onClick={next} autoFocus className="rounded-xl bg-sage px-6 py-3 font-semibold text-white hover:bg-sage-deep">
            {z.pos + 1 < z.ids.length ? "Next question →" : "See results"}
          </button>
        </div>
      )}
    </Card>
  );
}

function Prompts({ b, period }: { b: HistoryBundle; period: Period }) {
  const d = b.data;
  const ids = indexesIn(d, "t", d.CT.length, period);
  const [shown, setShown] = useState<Set<number>>(new Set());
  if (!ids.length) return <Card>No prompts in this period.</Card>;
  return (
    <div className="space-y-4">
      {ids.map((i, k) => {
        const c = d.CT[i];
        const open = shown.has(i);
        return (
          <Card key={i}>
            <p className="text-xs font-bold uppercase tracking-wider text-mute">Prompt {k + 1}</p>
            <h3 className="mb-1 font-bold text-ink">{c[0]}</h3>
            <p className="mb-3 text-ink">{c[1]}</p>
            <label className="sr-only" htmlFor={`draft-${i}`}>
              Your draft answer to prompt {k + 1}
            </label>
            <textarea
              id={`draft-${i}`}
              placeholder="Draft your answer here…"
              className="mb-3 min-h-24 w-full rounded-xl border border-line bg-cream px-4 py-3 text-ink placeholder:text-mute/60"
            />
            <button
              onClick={() => setShown((s) => {
                const t = new Set(s);
                if (open) t.delete(i);
                else t.add(i);
                return t;
              })}
              aria-expanded={open}
              className="rounded-xl border border-line px-4 py-2 font-semibold text-ink hover:bg-cream"
            >
              {open ? "Hide the model answer" : "Show the model answer"}
            </button>
            {open && (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-ink">
                {c[2].map((x, j) => (
                  <li key={j}>{x}</li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </div>
  );
}
