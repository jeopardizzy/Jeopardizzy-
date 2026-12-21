import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { loadHistory, type HistoryBundle } from "../lib/history/data";
import { UK_PERIODS, indexesIn } from "../lib/history/periods";
import type { Country, Period } from "../lib/history/types";
import { canUseHistoryPeriod, FREE_HISTORY_PERIOD } from "../lib/access";
import { hasAccess, useEntitlement } from "../store/entitlementStore";
import { useHistory } from "../store/historyStore";
import ReadView, { READ_TABS, type ReadTab } from "../components/history/ReadView";
import StudyView from "../components/history/StudyView";
import TestView from "../components/history/TestView";
import OlympiadView from "../components/history/OlympiadView";
import DrillsView from "../components/history/DrillsView";
import { Card, OpenStaxCredit, Pill, UkSources } from "../components/history/ui";

const VIEWS = [
  ["home", "🏠", "Home"],
  ["read", "📖", "Read"],
  ["study", "🗂️", "Flashcards"],
  ["test", "✅", "Test"],
  ["olympiad", "🏆", "Olympiad"],
  ["drills", "🎯", "Drills"],
] as const;
type View = (typeof VIEWS)[number][0];

/** Country Studies: British and US history (route /history/:country/:view/:sub). */
export default function History() {
  const { country, view, sub } = useParams();
  if (country !== "uk" && country !== "us") return <CountryPicker />;
  return <CountryStudy country={country} view={(VIEWS.some((v) => v[0] === view) ? view : "home") as View} sub={sub} />;
}

function CountryPicker() {
  const navigate = useNavigate();
  return (
    <main className="history stage-bg min-h-dvh px-4 py-10">
      <div className="mx-auto max-w-3xl text-center">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.3em] text-sage">🌍 Country Studies</p>
        <h1 className="font-display mb-3 text-3xl text-ink sm:text-4xl">What would you like to study?</h1>
        <p className="mb-8 text-mute">Textbook-style chapters, a timeline, flashcards, quizzes and Olympiad matching rounds.</p>
        <div className="grid gap-4 text-left sm:grid-cols-2">
          <button onClick={() => navigate("/history/uk")} className="rounded-3xl border border-line bg-surface p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
            <span className="text-4xl" aria-hidden>
              🇬🇧
            </span>
            <span className="font-display mt-2 block text-2xl text-ink">British History</span>
            <span className="block font-bold text-butter-deep">1066 – 2010</span>
            <span className="mt-2 block text-sm text-mute">Chapters · Timeline · Flashcards · Quizzes · Monarchs and prime ministers</span>
            <span className="mt-3 block text-sm font-semibold text-sage-deep">Medieval Britain is free. Every period with Full Club →</span>
          </button>
          <button onClick={() => navigate("/history/us")} className="rounded-3xl border border-line bg-surface p-6 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop">
            <span className="text-4xl" aria-hidden>
              🇺🇸
            </span>
            <span className="font-display mt-2 block text-2xl text-ink">US History</span>
            <span className="block font-bold text-butter-deep">1492 – 1650 · Section 1</span>
            <span className="mt-2 block text-sm text-mute">The Atlantic World: Portugal, Spain, England, France and the Netherlands</span>
            <span className="mt-3 inline-block rounded-full bg-butter-soft px-3 py-1 text-xs font-bold text-ink">More sections coming</span>
          </button>
        </div>
      </div>
    </main>
  );
}

function CountryStudy({ country, view, sub }: { country: Country; view: View; sub?: string }) {
  const navigate = useNavigate();
  const [bundle, setBundle] = useState<HistoryBundle | null>(null);
  const [failed, setFailed] = useState(false);
  const fullClub = useEntitlement(hasAccess);
  const openSheet = useEntitlement((s) => s.openSheet);
  const stored = useHistory((s) => s.progress[country].period);
  const setPeriod = useHistory((s) => s.setPeriod);
  const setLast = useHistory((s) => s.setLast);

  useEffect(() => {
    let live = true;
    setBundle(null);
    setFailed(false);
    loadHistory(country).then(
      (b) => live && setBundle(b),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [country]);

  useEffect(() => {
    if (view !== "home") setLast(country, sub ? `${view}/${sub}` : view);
  }, [country, view, sub, setLast]);

  // US History has one period; a British period without Full Club shows Medieval
  const period: Period = country === "us" ? "all" : canUseHistoryPeriod(country, stored, fullClub) ? stored : FREE_HISTORY_PERIOD;
  const go = (v: View, s?: string) => navigate(`/history/${country}${v === "home" ? "" : `/${v}`}${s ? `/${s}` : ""}`);
  const pick = (p: Period) => (canUseHistoryPeriod(country, p, fullClub) ? setPeriod(country, p) : openSheet());

  if (failed)
    return (
      <main className="history px-4 py-10">
        <Card className="mx-auto max-w-xl">The history course didn’t load. Check your connection and try again.</Card>
      </main>
    );
  if (!bundle || bundle.country !== country)
    return (
      <main className="history px-4 py-10" aria-busy>
        <p className="text-center text-mute">Loading…</p>
      </main>
    );

  const d = bundle.data;
  const hero = d.HERO[period] ?? d.HERO.all;
  return (
    <main className="history stage-bg min-h-dvh px-4 py-6 sm:py-8">
      <div className="mx-auto max-w-4xl">
        <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-sm text-mute">
          <button onClick={() => navigate("/history")} className="font-semibold hover:text-ink">
            🌍 Countries
          </button>
          <span aria-hidden>›</span>
          <span className="font-semibold text-ink">{country === "uk" ? "🇬🇧 British History" : "🇺🇸 US History"}</span>
        </nav>

        {country === "uk" && (
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Study period">
            {UK_PERIODS.map((p) => (
              <Pill key={p} on={period === p} onClick={() => pick(p)} locked={!canUseHistoryPeriod(country, p, fullClub)} color={d.PC2[p]}>
                {d.PL[p].replace(/ \(.*\)$/, "")}
                <span className="font-normal text-mute">{d.PY[p]}</span>
              </Pill>
            ))}
          </div>
        )}

        <div className="mb-6 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1 shadow-card" role="tablist" aria-label="Country Studies sections">
          {VIEWS.map(([id, icon, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={view === id}
              onClick={() => go(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                view === id ? "bg-sage-soft text-sage-deep" : "text-mute hover:text-ink"
              }`}
            >
              <span aria-hidden>{icon}</span>
              {label}
            </button>
          ))}
        </div>

        {view === "home" && <Home b={bundle} period={period} hero={hero} go={go} />}
        {view === "read" && (
          <ReadView
            b={bundle}
            period={period}
            tab={(READ_TABS.some((t) => t[0] === sub) ? sub : "chapters") as ReadTab}
            setTab={(t) => go("read", t)}
          />
        )}
        {view === "study" && <StudyView key={`${country}-${period}`} b={bundle} period={period} />}
        {view === "test" && <TestView b={bundle} period={period} tab={sub === "prompts" ? "prompts" : "quiz"} setTab={(t) => go("test", t === "quiz" ? undefined : t)} />}
        {view === "olympiad" && <OlympiadView b={bundle} period={period} />}
        {view === "drills" && <DrillsView b={bundle} period={period} />}

        {country === "us" ? <OpenStaxCredit /> : <UkSources />}
      </div>
    </main>
  );
}

function Home({ b, period, hero, go }: { b: HistoryBundle; period: Period; hero: [string, string, string]; go: (v: View, s?: string) => void }) {
  const d = b.data;
  const progress = useHistory((s) => s.progress[b.country]);
  const cards = indexesIn(d, "c", d.CARDS.length, period);
  const mastered = progress.mastered.filter((i) => cards.includes(i)).length;
  const questions = indexesIn(d, "q", d.QS.length, period).length;
  const best = progress.quizBest[period];
  const last = progress.last;
  const lastView = last?.split("/")[0] as View | undefined;
  const quick: [string, string, string, View, string?][] = [
    ["📖", "Read the chapters", "Textbook-style notes with cause-and-effect links", "read"],
    ["🕰️", "Browse the timeline", "Every key date, filtered by theme", "read", "timeline"],
    ["👤", "Meet the key figures", "Who did what, and when", "read", "figures"],
    ["🔤", "Learn the vocabulary", "A glossary for this period", "read", "glossary"],
    ["🗂️", "Flashcards", "Flip, shuffle and track what you know", "study"],
    ["✅", "Take the quiz", "Test what you remember", "test"],
    ["🏆", "Olympiad practice", "Matching rounds: dates, events and people", "olympiad"],
  ];
  return (
    <div>
      {lastView && VIEWS.some((v) => v[0] === lastView) && (
        <button onClick={() => go(lastView, last!.split("/")[1])} className="mb-4 w-full rounded-xl bg-butter-soft px-4 py-3 text-left font-semibold text-ink">
          ↻ Continue where you left off: {VIEWS.find((v) => v[0] === lastView)![2]}
        </button>
      )}
      <Card className="mb-6 text-center">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.25em] text-butter-deep">{hero[0]}</p>
        <h1 className="font-display mb-3 text-3xl text-ink sm:text-4xl">{hero[1]}</h1>
        <p className="mx-auto mb-6 max-w-2xl leading-relaxed text-mute">{hero[2]}</p>
        <button onClick={() => go("read")} className="font-display w-full rounded-2xl bg-sage px-8 py-4 text-xl text-white shadow-card transition hover:bg-sage-deep">
          Start reading →
        </button>
        <div className="mt-6 grid gap-4 text-left sm:grid-cols-2">
          <ProgressBar label="Flashcards mastered" value={mastered} total={cards.length} text={`${mastered} / ${cards.length}`} />
          <ProgressBar label="Best full quiz" value={best ?? 0} total={questions} text={best == null ? "Not taken yet" : `${best} / ${questions}`} />
        </div>
      </Card>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-mute">Jump straight in</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {quick.map(([icon, title, text, v, s]) => (
          <button key={title} onClick={() => go(v, s)} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition hover:-translate-y-0.5">
            <span className="text-2xl" aria-hidden>
              {icon}
            </span>
            <span>
              <b className="block text-ink">{title}</b>
              <span className="text-sm text-mute">{text}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ProgressBar({ label, value, total, text }: { label: string; value: number; total: number; text: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="text-mute">{label}</span>
        <b className="text-ink">{text}</b>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="h-full bg-sage" style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}
