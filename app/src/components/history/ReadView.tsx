import { useMemo, useState } from "react";
import type { HistoryBundle } from "../../lib/history/data";
import { diagramsIn, glossaryIn, indexesIn, readMinutes, timelineIn } from "../../lib/history/periods";
import { splitLabel } from "../../lib/history/richText";
import type { Period } from "../../lib/history/types";
import { Card, Pill, Rich, shortTitle } from "./ui";

export const READ_TABS = [
  ["chapters", "Chapters"],
  ["timeline", "Timeline"],
  ["figures", "Key figures"],
  ["diagrams", "Diagrams"],
  ["glossary", "Glossary"],
] as const;
export type ReadTab = (typeof READ_TABS)[number][0];

/** Read: the chapters, timeline, key figures, diagrams and glossary of the period. */
export default function ReadView({ b, period, tab, setTab }: { b: HistoryBundle; period: Period; tab: ReadTab; setTab: (t: ReadTab) => void }) {
  return (
    <div>
      <h2 className="font-display mb-1 text-2xl text-ink">Read</h2>
      <p className="mb-4 text-mute">The chapters, a timeline you can filter, key figures, diagrams and a glossary.</p>
      <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {READ_TABS.map(([id, label]) => (
          <Pill key={id} on={tab === id} onClick={() => setTab(id)}>
            {label}
          </Pill>
        ))}
      </div>
      {tab === "chapters" && <Chapters b={b} period={period} />}
      {tab === "timeline" && <Timeline b={b} period={period} />}
      {tab === "figures" && <Figures b={b} period={period} />}
      {tab === "diagrams" && <Diagrams b={b} period={period} />}
      {tab === "glossary" && <Glossary b={b} period={period} />}
    </div>
  );
}

function Chapters({ b, period }: { b: HistoryBundle; period: Period }) {
  const d = b.data;
  const ids = indexesIn(d, "n", d.NOTES.length, period);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Set<number>>(() => new Set(ids.slice(0, 1)));
  const q = query.trim().toLowerCase();

  const jump = (n: number) => {
    setOpen((s) => new Set(s).add(n));
    requestAnimationFrame(() => document.getElementById(`chapter-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const chapters = ids
    .map((n) => {
      const e = d.NOTES[n];
      // with a search, keep the paragraphs that match (and their section heading)
      let heading: string | null = null;
      const items: { kind: string; text: string; headingFirst?: string }[] = [];
      for (const [k, x] of e.i) {
        if (k === "h") {
          heading = x;
          if (!q) items.push({ kind: "h", text: x });
          continue;
        }
        if (q && !x.toLowerCase().includes(q) && !(heading ?? "").toLowerCase().includes(q)) continue;
        if (q && heading) {
          items.push({ kind: "h", text: heading });
          heading = null;
        }
        items.push({ kind: k, text: x });
      }
      const hits = items.filter((x) => x.kind !== "h").length;
      return { n, e, items, hits };
    })
    .filter((c) => !q || c.hits > 0);

  return (
    <div>
      <p className="mb-3 text-sm text-mute">
        Highlights: <span className="kw-date">dates</span> · <span className="kw-person">people</span> ·{" "}
        <span className="kw-event">events and terms</span> · <span className="kw-number">numbers</span> ·{" "}
        <strong className="rich-bold">bold</strong> = the facts to remember.
      </p>
      <label htmlFor="notes-search" className="sr-only">
        Search the chapters
      </label>
      <input
        id="notes-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search the chapters (dates, names, places)…"
        className="mb-3 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-ink placeholder:text-mute/60"
      />
      {!q && (
        <div className="mb-3 flex flex-wrap gap-2">
          {ids.map((n) => (
            <Pill key={n} onClick={() => jump(n)}>
              {shortTitle(d.NOTES[n].t)}
            </Pill>
          ))}
        </div>
      )}
      <div className="mb-4 flex gap-2">
        <Pill onClick={() => setOpen(new Set(ids))}>Expand all</Pill>
        <Pill onClick={() => setOpen(new Set())}>Collapse all</Pill>
      </div>
      {!chapters.length && <Card>No chapters match “{query}”. Try a shorter word.</Card>}
      {chapters.map(({ n, e, items, hits }, k) => {
        const isOpen = !!q || open.has(n);
        const kf = !q ? b.keyFacts(e, n) : null;
        const next = chapters[k + 1];
        return (
          <details
            key={n}
            id={`chapter-${n}`}
            open={isOpen}
            onToggle={(ev) => {
              const now = (ev.currentTarget as HTMLDetailsElement).open;
              if (now !== open.has(n) && !q) setOpen((s) => {
                const t = new Set(s);
                if (now) t.add(n);
                else t.delete(n);
                return t;
              });
            }}
            className="mb-3 rounded-2xl border border-line bg-surface shadow-card"
          >
            <summary className="flex cursor-pointer items-start justify-between gap-3 px-5 py-4">
              <span className="font-display text-lg text-ink">{e.t}</span>
              <span className="shrink-0 text-xs text-mute">{q ? `${hits} match${hits === 1 ? "" : "es"}` : `${readMinutes(e.i)} min read`}</span>
            </summary>
            {isOpen && (
              <div className="px-5 pb-5">
                {kf && kf.dates.length + kf.figures.length + kf.terms.length >= 4 && (
                  <details className="mb-5 rounded-xl border border-line border-l-4 border-l-butter-deep bg-cream">
                    <summary className="cursor-pointer px-4 py-3 font-bold text-ink">
                      Key dates, figures and terms{" "}
                      <span className="text-sm font-normal text-mute">
                        ({kf.dates.length} dates · {kf.figures.length} figures · {kf.terms.length} terms)
                      </span>
                    </summary>
                    <div className="grid gap-5 px-4 pb-4 sm:grid-cols-[3fr_2fr]">
                      <div>
                        <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-sage-deep">Dates</h5>
                        <ul className="max-h-96 overflow-auto">
                          {kf.dates.map(([when, text], i) => (
                            <li key={i} className="border-b border-line py-1.5 text-sm">
                              <b className="kw-date">{when}</b> <span className="text-mute">{text}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-sage-deep">Figures</h5>
                        <div className="mb-3">
                          {kf.figures.map(([name, about]) => (
                            <span key={name} title={about || undefined} className="kw-person mr-1 mb-1 inline-block rounded-full border border-line bg-surface px-2.5 py-0.5 text-sm">
                              {name}
                            </span>
                          ))}
                        </div>
                        <h5 className="mb-2 text-xs font-bold uppercase tracking-wider text-sage-deep">Key terms and events</h5>
                        <div>
                          {kf.terms.map((t) => (
                            <span key={t} className="mr-1 mb-1 inline-block rounded-full border border-line bg-surface px-2.5 py-0.5 text-sm">
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </details>
                )}
                {!q && (d.DGM[String(n)] ?? []).map((i) => <Diagram key={i} html={d.DGS[i]} />)}
                {items.map((it, i) => (
                  <NoteItem key={i} b={b} kind={it.kind} text={it.text} query={q} />
                ))}
                {!q && next && (
                  <div className="mt-6 flex justify-end">
                    <Pill on onClick={() => jump(next.n)}>
                      Next: {shortTitle(next.e.t)} →
                    </Pill>
                  </div>
                )}
              </div>
            )}
          </details>
        );
      })}
    </div>
  );
}

function NoteItem({ b, kind, text, query }: { b: HistoryBundle; kind: string; text: string; query: string }) {
  if (kind === "h") return <h4 className="mt-6 mb-2 border-b-2 border-sage-soft pb-1.5 font-bold text-sage-deep">{text}</h4>;
  if (kind === "p")
    return (
      <p className="mb-4 max-w-[68ch] text-[17px] leading-[1.85] text-ink">
        <Rich pieces={b.rich(text, query)} />
      </p>
    );
  if (kind === "c")
    return (
      <aside className="mb-5 max-w-[68ch] rounded-xl border-l-4 border-butter-deep bg-sage-soft px-4 py-3 leading-relaxed">
        <span className="mb-1 block text-xs font-bold uppercase tracking-wider text-sage-deep">Connect the dots</span>
        <Rich pieces={b.rich(text, query)} />
      </aside>
    );
  const label = splitLabel(text);
  return (
    <p className="mb-3 max-w-[78ch] rounded-xl border border-line border-l-4 border-l-sage bg-cream px-4 py-3 leading-relaxed">
      {label ? (
        <>
          <strong className="mb-1 block text-sm text-sage-deep">
            <Rich pieces={b.rich(label[0], query, false)} />
          </strong>
          <Rich pieces={b.rich(label[1], query)} />
        </>
      ) : (
        <Rich pieces={b.rich(text, query)} />
      )}
    </p>
  );
}

/**
 * A diagram from the course data. The HTML is bundled with the app (generated
 * by tools/history/extract.cjs from the course page), never user input.
 */
function Diagram({ html }: { html: string }) {
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

function Diagrams({ b, period }: { b: HistoryBundle; period: Period }) {
  const ids = diagramsIn(b.data, period);
  return ids.length ? <>{ids.map((i) => <Diagram key={i} html={b.data.DGS[i]} />)}</> : <Card>No diagrams in this period.</Card>;
}

function Timeline({ b, period }: { b: HistoryBundle; period: Period }) {
  const [cat, setCat] = useState("all");
  const events = timelineIn(b.data, period, cat);
  const CATN = b.meta.CATN;
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {["all", ...Object.keys(CATN)].map((c) => (
          <Pill key={c} on={cat === c} onClick={() => setCat(c)}>
            {c === "all" ? "All" : CATN[c]}
          </Pill>
        ))}
      </div>
      <ol className="relative border-l-2 border-line pl-5">
        {events.map((t, i) => (
          <li key={i} className="mb-5">
            <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-sage" aria-hidden />
            <p className="text-xs font-bold uppercase tracking-wider text-butter-deep">
              {t[1]} · {CATN[t[2]]}
            </p>
            <h3 className="font-bold text-ink">{t[3]}</h3>
            <p className="text-sm leading-relaxed text-mute">{t[4]}</p>
          </li>
        ))}
      </ol>
      {!events.length && <Card>No events here.</Card>}
    </div>
  );
}

function Figures({ b, period }: { b: HistoryBundle; period: Period }) {
  const d = b.data;
  const inP = useMemo(() => indexesIn(d, "f", d.FIG.length, period).map((i) => d.FIG[i]), [d, period]);
  const groups = ["All", ...new Set(inP.map((f) => f[1]))];
  const [group, setGroup] = useState("All");
  const [query, setQuery] = useState("");
  const g = groups.includes(group) ? group : "All";
  const q = query.toLowerCase();
  const list = inP.filter((x) => (g === "All" || x[1] === g) && (!q || (x[0] + x[2] + x[3]).toLowerCase().includes(q)));
  const label = (k: string) => d.GROUPS?.[k]?.[0] ?? k;
  return (
    <div>
      <label htmlFor="fig-search" className="sr-only">
        Search figures
      </label>
      <input
        id="fig-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search figures…"
        className="mb-3 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-ink placeholder:text-mute/60"
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {groups.map((x) => (
          <Pill key={x} on={g === x} onClick={() => setGroup(x)}>
            {x === "All" ? "All" : label(x)}
          </Pill>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((x) => (
          <Card key={x[0]}>
            <h3 className="font-bold text-ink">{x[0]}</h3>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-butter-deep">
              {x[2]} · {label(x[1])}
            </p>
            <p className="text-sm leading-relaxed text-mute">{x[3]}</p>
          </Card>
        ))}
      </div>
      {!list.length && <p className="text-mute">No figures match.</p>}
    </div>
  );
}

function Glossary({ b, period }: { b: HistoryBundle; period: Period }) {
  const [query, setQuery] = useState("");
  const list = glossaryIn(b.data, period, query);
  let letter = "";
  return (
    <div>
      <label htmlFor="gloss-search" className="sr-only">
        Search the glossary
      </label>
      <input
        id="gloss-search"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search terms (e.g. scutage, appeasement)…"
        className="mb-3 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-ink placeholder:text-mute/60"
      />
      <p className="mb-3 text-sm text-mute">
        {list.length} term{list.length === 1 ? "" : "s"}
      </p>
      {list.map((g) => {
        const l = g[0][0].toUpperCase();
        const head = l !== letter;
        letter = l;
        return (
          <div key={g[0]}>
            {head && <h4 className="font-display mt-4 mb-2 text-xl text-sage">{l}</h4>}
            <div className="mb-2 rounded-xl border border-line bg-surface px-4 py-3">
              <b className="text-ink">{g[0]}</b>
              {period === "all" && b.meta.GP[g[2]] && b.country === "uk" && (
                <span className="ml-2 text-xs uppercase tracking-wider text-mute">{b.meta.GP[g[2]]}</span>
              )}
              <p className="text-sm leading-relaxed text-mute">{g[1]}</p>
            </div>
          </div>
        );
      })}
      {!list.length && <Card>No terms match “{query}”.</Card>}
    </div>
  );
}
