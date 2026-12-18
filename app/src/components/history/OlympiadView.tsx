import { useMemo, useState } from "react";
import type { HistoryBundle } from "../../lib/history/data";
import { bankIn } from "../../lib/history/periods";
import { checkRound, erasForPeriod, newRound, type Round } from "../../lib/history/olympiad";
import type { Pair, Period } from "../../lib/history/types";
import { useHistory } from "../../store/historyStore";
import { Card, Pill } from "./ui";

const LETTERS = "ABCDEFGHIJ";

/** Olympiad practice: match dates, events, figures and descriptions in fresh rounds. */
export default function OlympiadView({ b, period }: { b: HistoryBundle; period: Period }) {
  const d = b.data;
  const us = b.country === "us";
  const bank = useMemo(() => bankIn(d, period), [d, period]);
  const stats = useHistory((s) => s.progress[b.country].olympiad);
  const recordRound = useHistory((s) => s.recordRound);
  const [mode, setMode] = useState("mixed");
  const [size, setSize] = useState(8);
  const [era, setEra] = useState(0);
  const eras = erasForPeriod(us ? "all" : period, d.ERAS.length);
  const eraOk = eras.includes(era) ? era : 0;

  const fresh = (o: { mode?: string; size?: number; era?: number } = {}, from?: Pair[]) =>
    newRound(bank, { mode: o.mode ?? mode, size: o.size ?? size, era: o.era ?? eraOk, us }, Math.random, from);
  const [round, setRound] = useState<Round>(() => fresh());
  const [roundKey, setRoundKey] = useState(`${b.country}-${period}`);
  const [links, setLinks] = useState<Record<number, number>>({});
  const [current, setCurrent] = useState<number | null>(null);
  const [result, setResult] = useState<{ right: number; missed: Pair[] } | null>(null);
  const [missed, setMissed] = useState<Pair[]>([]);

  // a new period starts a new round
  if (roundKey !== `${b.country}-${period}`) {
    setRoundKey(`${b.country}-${period}`);
    setRound(fresh({ era: 0 }));
    setEra(0);
    setLinks({});
    setCurrent(null);
    setResult(null);
    setMissed([]);
  }

  const restart = (r: Round) => {
    setRound(r);
    setLinks({});
    setCurrent(null);
    setResult(null);
  };

  const n = round.items.length;
  const leftOf: Record<number, number> = {};
  Object.entries(links).forEach(([l, r]) => (leftOf[r] = Number(l)));

  const check = () => {
    const res = checkRound(round, links);
    setResult(res);
    setMissed(res.missed);
    setCurrent(null);
    recordRound(b.country, res.right, n);
  };

  return (
    <div>
      <h2 className="font-display mb-1 text-2xl text-ink">Olympiad practice</h2>
      <p className="mb-4 text-mute">Choose a task type, a round size and an era. Every round is drawn fresh.</p>
      <Card className="mb-4">
        <div className="mb-3 flex flex-wrap gap-2">
          {b.meta.OMODES.map(([id, label]) => (
            <Pill key={id} on={mode === id} onClick={() => (setMode(id), restart(fresh({ mode: id })))}>
              {label}
            </Pill>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-mute">Pairs per round</span>
          {[6, 8, 10].map((s) => (
            <Pill key={s} on={size === s} onClick={() => (setSize(s), restart(fresh({ size: s })))}>
              {s}
            </Pill>
          ))}
          <span className="ml-2 text-sm text-mute">Era</span>
          {eras.map((i) => (
            <Pill key={i} on={eraOk === i} onClick={() => (setEra(i), restart(fresh({ era: i })))}>
              {d.ERAS[i]}
            </Pill>
          ))}
        </div>
      </Card>

      {n < 2 ? (
        <Card>Not enough pairs for this task and era. Choose All Eras or another task.</Card>
      ) : (
        <Card>
          <p className="mb-4 text-sm text-mute">
            Tap an item on the left, then its match on the right. Tap a linked item again to change its pair, or × to unlink it.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              {round.items.map((x, i) => {
                const k = links[i];
                const ok = result && k === i;
                return (
                  <div key={i}>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => !result && setCurrent(current === i ? null : i)}
                        disabled={!!result}
                        aria-pressed={current === i}
                        className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm ${
                          result ? (ok ? "border-sage bg-sage-soft" : "border-coral bg-coral/10") : current === i ? "border-2 border-sage bg-sage-soft" : "border-line bg-surface"
                        }`}
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cream text-xs font-bold">{i + 1}</span>
                        <span className="flex-1">{x[1]}</span>
                        {k != null && <span className="text-xs font-bold text-sage-deep">→ {LETTERS[round.order.indexOf(k)]}</span>}
                      </button>
                      {k != null && !result && (
                        <button
                          onClick={() => {
                            const t = { ...links };
                            delete t[i];
                            setLinks(t);
                          }}
                          aria-label={`Unlink pair ${i + 1}`}
                          className="rounded-lg px-2 text-mute hover:text-ink"
                        >
                          ×
                        </button>
                      )}
                    </div>
                    {result && !ok && (
                      <p className="mt-1 rounded-lg bg-coral/10 px-3 py-1.5 text-xs text-ink">
                        Correct match: <b>{LETTERS[round.order.indexOf(i)]}</b> – {x[2]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="space-y-2">
              {round.order.map((k, j) => {
                const l = leftOf[k];
                return (
                  <button
                    key={k}
                    onClick={() => {
                      if (result || current == null) return;
                      const t = { ...links };
                      for (const i in t) if (t[i] === k) delete t[i];
                      t[current] = k;
                      setLinks(t);
                      setCurrent(null);
                    }}
                    disabled={!!result}
                    className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm ${
                      l != null && result ? (l === k ? "border-sage bg-sage-soft" : "border-coral bg-coral/10") : "border-line bg-surface hover:bg-cream"
                    }`}
                  >
                    <span className="font-bold text-butter-deep">{LETTERS[j]}</span>
                    <span className="flex-1">{round.items[k][2]}</span>
                    {l != null && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cream text-xs font-bold">{l + 1}</span>}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={check} disabled={!!result} className="rounded-xl bg-sage px-5 py-3 font-semibold text-white disabled:opacity-40">
              Check answers
            </button>
            <button onClick={() => restart(fresh())} className="rounded-xl border border-line px-5 py-3 font-semibold text-ink">
              New round →
            </button>
            {missed.length > 0 && (
              <button onClick={() => restart(fresh({}, missed))} className="rounded-xl border border-line px-5 py-3 font-semibold text-ink">
                Practise the {missed.length} missed
              </button>
            )}
          </div>
          {result && (
            <p role="status" className="mt-4 rounded-xl bg-butter-soft px-4 py-3 text-sm text-ink">
              <b data-testid="olympiad-result">
                This round: {result.right} / {n}.
              </b>{" "}
              Wrong or unlinked pairs show the right match.
            </p>
          )}
        </Card>
      )}
      <Card className="mt-4">
        <b className="text-ink">Your Olympiad stats</b>
        <p className="text-sm text-mute">
          Rounds: {stats.rounds} · Right pairs: {stats.right} / {stats.total}
          {stats.total > 0 && ` (${Math.round((stats.right / stats.total) * 100)}%)`} · Best round: {stats.best == null ? "–" : `${stats.best}%`}
        </p>
      </Card>
    </div>
  );
}
