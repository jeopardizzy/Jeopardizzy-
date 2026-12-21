import { useEffect, useMemo, useState } from "react";
import type { HistoryBundle } from "../../lib/history/data";
import { indexesIn } from "../../lib/history/periods";
import { shuffle } from "../../lib/random";
import type { Period } from "../../lib/history/types";
import { useHistory } from "../../store/historyStore";
import { Card, Pill } from "./ui";

/** Flashcards: filter by kind, shuffle, review unmastered only, mark mastered. */
export default function StudyView({ b, period }: { b: HistoryBundle; period: Period }) {
  const d = b.data;
  const mastered = useHistory((s) => s.progress[b.country].mastered);
  const toggle = useHistory((s) => s.toggleMastered);
  const [cat, setCat] = useState("All");
  const [unmasteredOnly, setUnmasteredOnly] = useState(false);
  const [order, setOrder] = useState<number[]>(() => d.CARDS.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const inP = useMemo(() => new Set(indexesIn(d, "c", d.CARDS.length, period)), [d, period]);
  const deck = order.filter((i) => inP.has(i) && (cat === "All" || d.CARDS[i][0] === cat) && (!unmasteredOnly || !mastered.includes(i)));
  const at = Math.min(pos, Math.max(0, deck.length - 1));
  const id = deck[at];
  const masteredHere = mastered.filter((i) => inP.has(i)).length;

  const go = (step: number) => {
    if (!deck.length) return;
    setPos((at + step + deck.length) % deck.length);
    setFlipped(false);
  };

  // Space flips, arrows move (not while typing)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/INPUT|TEXTAREA|SELECT/.test((document.activeElement?.tagName ?? "").toUpperCase())) return;
      if (e.key === " ") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const reset = () => {
    setPos(0);
    setFlipped(false);
  };

  return (
    <div>
      <h2 className="font-display mb-1 text-2xl text-ink">Flashcards</h2>
      <p className="mb-4 text-mute">Tap a card or press Space to flip it. The arrow keys move between cards.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        {Object.entries(b.meta.FCAT).map(([k, label]) => (
          <Pill key={k} on={cat === k} onClick={() => (setCat(k), reset())}>
            {label}
          </Pill>
        ))}
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        <Pill onClick={() => (setOrder(shuffle([...order], Math.random)), reset())}>Shuffle</Pill>
        <Pill on={unmasteredOnly} onClick={() => (setUnmasteredOnly(!unmasteredOnly), reset())}>
          Review unmastered only
        </Pill>
      </div>

      {id === undefined ? (
        <Card>
          No cards here.{" "}
          {unmasteredOnly && "Everything in this view is mastered. Turn off “Review unmastered only” to see all the cards."}
        </Card>
      ) : (
        <div className="mx-auto max-w-xl">
          <div className="mb-2 flex justify-between text-sm text-mute">
            <span>
              Card <b className="text-ink">{at + 1}</b> of {deck.length}
            </span>
            <span>
              Mastered <b className="text-ink">{masteredHere}</b> / {inP.size}
            </span>
          </div>
          <button
            className={`flip-card block w-full text-left ${flipped ? "flipped" : ""}`}
            onClick={() => setFlipped(!flipped)}
            aria-label={flipped ? `Answer: ${d.CARDS[id][2]}. Tap to see the question.` : `${d.CARDS[id][1]}. Tap to see the answer.`}
          >
            <div className="flip-inner">
              <div className="flip-face flex flex-col items-center justify-center overflow-auto rounded-3xl border border-line bg-surface p-7 text-center shadow-card">
                <span className="mb-3 text-xs font-bold uppercase tracking-wider text-butter-deep">{b.meta.FCAT[d.CARDS[id][0]]}</span>
                <span className="font-display text-2xl text-ink">{d.CARDS[id][1]}</span>
              </div>
              <div className="flip-face flip-back flex flex-col items-center justify-center overflow-auto rounded-3xl border border-line bg-cream p-7 text-center shadow-card">
                <span className="mb-3 text-xs font-bold uppercase tracking-wider text-butter-deep">Answer</span>
                <span className="text-lg leading-relaxed text-ink">{d.CARDS[id][2]}</span>
              </div>
            </div>
          </button>
          <div className="mt-4 flex justify-center gap-2">
            <Pill onClick={() => go(-1)}>← Previous</Pill>
            <Pill onClick={() => setFlipped(!flipped)}>Flip</Pill>
            <Pill onClick={() => go(1)}>Next →</Pill>
          </div>
          <div className="mt-3 flex justify-center">
            <button
              onClick={() => toggle(b.country, id)}
              aria-pressed={mastered.includes(id)}
              className={`rounded-xl px-6 py-3 font-semibold transition ${
                mastered.includes(id) ? "border border-line bg-surface text-sage-deep" : "bg-sage text-white hover:bg-sage-deep"
              }`}
            >
              {mastered.includes(id) ? "✓ Mastered (undo)" : "Mark as mastered"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
