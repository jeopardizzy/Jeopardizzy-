import { useState } from "react";
import type { HistoryBundle } from "../../lib/history/data";
import { indexesIn, monarchInPeriod, primeMinisterInPeriod, reignLength, termsLabel } from "../../lib/history/periods";
import type { Period } from "../../lib/history/types";
import { Card, Dialog, Pill } from "./ui";

/**
 * Focused drills: monarchs and prime ministers (British), the people of the
 * Atlantic World (US). Each box opens the key facts; "hide dates" turns the
 * grid into a recall drill.
 */
export default function DrillsView({ b, period }: { b: HistoryBundle; period: Period }) {
  const [tab, setTab] = useState<"mon" | "pm">("mon");
  const [hide, setHide] = useState(false);
  return (
    <div>
      <h2 className="font-display mb-1 text-2xl text-ink">Focused drills</h2>
      <p className="mb-4 text-mute">Short, targeted practice. Tap any box for the most important details.</p>
      {b.country === "uk" && (
        <div className="mb-3 flex gap-2" role="tablist">
          <Pill on={tab === "mon"} onClick={() => setTab("mon")}>
            👑 Monarchs and dynasties
          </Pill>
          <Pill on={tab === "pm"} onClick={() => setTab("pm")}>
            🏛️ Prime ministers
          </Pill>
        </div>
      )}
      <div className="mb-4">
        <Pill on={hide} onClick={() => setHide(!hide)}>
          🎯 Drill mode: hide dates
        </Pill>
      </div>
      {b.country === "us" ? <UsPeople b={b} hide={hide} /> : tab === "mon" ? <Monarchs b={b} period={period} hide={hide} /> : <PrimeMinisters b={b} period={period} hide={hide} />}
    </div>
  );
}

function Box({ color, top, name, sub, hide, onClick, label }: { color: string; top: string; name: string; sub?: string; hide: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={label}
      className="rounded-xl border border-line border-l-4 bg-surface px-3 py-2.5 text-left shadow-card transition hover:-translate-y-0.5"
      style={{ borderLeftColor: color }}
    >
      <span className={`block text-xs font-bold ${hide ? "text-transparent select-none" : "text-mute"}`}>{hide ? "????" : top}</span>
      <b className="block text-ink">{name}</b>
      {sub && <i className={`block text-sm ${hide ? "text-transparent select-none" : "text-mute"}`}>{hide ? "…" : sub}</i>}
    </button>
  );
}

function Group({ title, years, color, children }: { title: string; years: string; color: string; children: React.ReactNode }) {
  return (
    <section className="mb-5">
      <div className="mb-2 flex items-baseline justify-between border-b-2 pb-1" style={{ borderColor: color }}>
        <h3 className="font-bold" style={{ color }}>
          {title}
        </h3>
        <span className="text-sm text-mute">{years}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">{children}</div>
    </section>
  );
}

function Monarchs({ b, period, hide }: { b: HistoryBundle; period: Period; hide: boolean }) {
  const { MON, DYN } = b.drills!;
  const [dyn, setDyn] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const byId = Object.fromEntries(DYN.map((x) => [x.id, x]));
  const inP = MON.map((_, i) => i).filter((i) => monarchInPeriod(MON[i], period));
  const dyns = DYN.filter((x) => inP.some((i) => MON[i].dynasty === x.id));
  const dynOk = dyns.some((x) => x.id === dyn) ? dyn : "all";
  const vis = inP.filter((i) => dynOk === "all" || MON[i].dynasty === dynOk);

  // consecutive monarchs of one house form a group (the Stuarts return after the Interregnum)
  const groups: { id: string; again: boolean; items: number[] }[] = [];
  const seen = new Set<string>();
  for (const i of vis) {
    const g = groups[groups.length - 1];
    if (g && g.id === MON[i].dynasty) g.items.push(i);
    else {
      groups.push({ id: MON[i].dynasty, again: seen.has(MON[i].dynasty), items: [i] });
      seen.add(MON[i].dynasty);
    }
  }

  const m = open != null ? MON[open] : null;
  const at = open != null ? vis.indexOf(open) : -1;
  return (
    <div>
      <p className="mb-2 text-sm text-mute">
        {vis.length} of {MON.length} monarchs
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <Pill on={dynOk === "all"} onClick={() => setDyn("all")}>
          All houses
        </Pill>
        {dyns.map((x) => (
          <Pill key={x.id} on={dynOk === x.id} onClick={() => setDyn(x.id)} color={x.color}>
            {x.name.replace("House of ", "").replace("The ", "")}
          </Pill>
        ))}
      </div>
      {groups.map((g, k) => {
        const dn = byId[g.id];
        return (
          <Group key={k} title={dn.name + (g.again ? " (restored)" : "")} years={dn.years} color={dn.color}>
            {g.items.map((i) => (
              <Box
                key={i}
                color={dn.color}
                top={MON[i].years}
                name={MON[i].name}
                sub={MON[i].epithet}
                hide={hide}
                onClick={() => setOpen(i)}
                label={`Details for ${MON[i].name}${MON[i].epithet ? `, ${MON[i].epithet}` : ""}`}
              />
            ))}
          </Group>
        );
      })}
      {m && (
        <Dialog
          title={m.name}
          color={byId[m.dynasty].color}
          onClose={() => setOpen(null)}
          footer={
            <>
              <Pill onClick={() => at > 0 && setOpen(vis[at - 1])}>← {at > 0 ? MON[vis[at - 1]].name : "Start"}</Pill>
              <Pill onClick={() => at < vis.length - 1 && setOpen(vis[at + 1])}>{at < vis.length - 1 ? MON[vis[at + 1]].name : "End"} →</Pill>
            </>
          }
        >
          <p className="text-xs font-bold uppercase tracking-wider text-mute">
            {byId[m.dynasty].name} · {byId[m.dynasty].years}
          </p>
          <h2 className="font-display text-3xl text-ink">{m.name}</h2>
          {m.epithet && <p className="text-lg italic text-mute">{m.epithet}</p>}
          <p className="mb-4 mt-2 flex flex-wrap gap-3 text-sm text-mute">
            <span>📅 {m.years}</span>
            {reignLength(m.years) != null && <span>⏳ {reignLength(m.years)} years</span>}
            <span>
              No. {open! + 1} of {MON.length}
            </span>
          </p>
          {m.motto && <blockquote className="mb-4 border-l-4 border-butter pl-3 italic text-ink">“{m.motto}”</blockquote>}
          <h4 className="mb-2 font-bold text-ink">Key achievements</h4>
          <ul className="mb-4 list-disc space-y-1.5 pl-5 text-ink">
            {m.achievements.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-1.5">
            {m.tags.map((t) => (
              <span key={t} className="rounded-full border border-line bg-cream px-3 py-1 text-xs">
                {t}
              </span>
            ))}
          </div>
          {m.controversy && (
            <p className="mt-4 rounded-xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm leading-relaxed text-ink">
              <b className="text-coral">Controversy:</b> {m.controversy}
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}

function PrimeMinisters({ b, period, hide }: { b: HistoryBundle; period: Period; hide: boolean }) {
  const { PM, PMG, UGOV } = b.drills!;
  const [era, setEra] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const byId = Object.fromEntries(PMG.map((x) => [x.id, x]));
  const inP = PM.map((_, i) => i).filter((i) => primeMinisterInPeriod(PM[i], period));
  if (!inP.length)
    return (
      <Card>
        <b className="text-ink">There were no prime ministers in this period.</b>
        <p className="text-mute">The office began with Robert Walpole in 1721. Choose Rise of Power or a later period.</p>
      </Card>
    );
  const gs = PMG.filter((x) => inP.some((i) => PM[i].g === x.id));
  const eraOk = gs.some((x) => x.id === era) ? era : "all";
  const vis = inP.filter((i) => eraOk === "all" || PM[i].g === eraOk);
  const groups: { id: string; items: number[] }[] = [];
  for (const i of vis) {
    const g = groups[groups.length - 1];
    if (g && g.id === PM[i].g) g.items.push(i);
    else groups.push({ id: PM[i].g, items: [i] });
  }
  const p = open != null ? PM[open] : null;
  const at = open != null ? vis.indexOf(open) : -1;
  return (
    <div>
      <p className="mb-2 text-sm text-mute">
        {vis.length} of {PM.length} prime ministers (1721 to today)
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <Pill on={eraOk === "all"} onClick={() => setEra("all")}>
          All eras
        </Pill>
        {gs.map((x) => (
          <Pill key={x.id} on={eraOk === x.id} onClick={() => setEra(x.id)} color={x.color}>
            {x.name}
          </Pill>
        ))}
      </div>
      {groups.map((g, k) => {
        const e = byId[g.id];
        return (
          <Group key={k} title={e.name} years={e.years} color={e.color}>
            {g.items.map((i) => (
              <Box key={i} color={e.color} top={termsLabel(PM[i])} name={PM[i].n} sub={PM[i].p} hide={hide} onClick={() => setOpen(i)} label={`Details for ${PM[i].n}`} />
            ))}
          </Group>
        );
      })}
      <p className="mt-4 text-xs text-mute">Parties and dates follow the GOV.UK “Past Prime Ministers” list. Each card links to the full GOV.UK biography.</p>
      {p && (
        <Dialog
          title={p.n}
          color={byId[p.g].color}
          onClose={() => setOpen(null)}
          footer={
            <>
              <Pill onClick={() => at > 0 && setOpen(vis[at - 1])}>← {at > 0 ? PM[vis[at - 1]].n : "Start"}</Pill>
              <Pill onClick={() => at < vis.length - 1 && setOpen(vis[at + 1])}>{at < vis.length - 1 ? PM[vis[at + 1]].n : "End"} →</Pill>
            </>
          }
        >
          <p className="text-xs font-bold uppercase tracking-wider text-mute">
            {byId[p.g].name} · {byId[p.g].years}
          </p>
          <h2 className="font-display text-3xl text-ink">{p.n}</h2>
          <p className="text-lg italic text-mute">{p.f}</p>
          <p className="mb-4 mt-2 flex flex-wrap gap-3 text-sm text-mute">
            <span>🏛️ {p.p}</span>
            <span>📅 {termsLabel(p)}</span>
            <span>Born–died {p.l}</span>
          </p>
          {p.q && <blockquote className="mb-4 border-l-4 border-butter pl-3 italic text-ink">“{p.q}”</blockquote>}
          <h4 className="mb-2 font-bold text-ink">Key events</h4>
          <ul className="mb-4 list-disc space-y-1.5 pl-5 text-ink">
            {p.e.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-1.5">
            {p.k.map((t) => (
              <span key={t} className="rounded-full border border-line bg-cream px-3 py-1 text-xs">
                {t}
              </span>
            ))}
          </div>
          {p.c && (
            <p className="mt-4 rounded-xl border border-line bg-sage-soft px-4 py-3 text-sm leading-relaxed text-ink">
              <b className="text-sage-deep">In a sentence:</b> {p.c}
            </p>
          )}
          <p className="mt-4 text-sm">
            <a href={p.u} target="_blank" rel="noopener noreferrer" className="font-semibold text-sage-deep underline">
              {p.u === UGOV ? "All past prime ministers on GOV.UK ↗" : "Full biography on GOV.UK ↗"}
            </a>
          </p>
        </Dialog>
      )}
    </div>
  );
}

function UsPeople({ b, hide }: { b: HistoryBundle; hide: boolean }) {
  const d = b.data;
  const groups = d.GROUPS ?? {};
  const [g, setG] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const all = indexesIn(d, "f", d.FIG.length, "all");
  const vis = all.filter((i) => g === "all" || d.FIG[i][1] === g);
  const f = open != null ? d.FIG[open] : null;
  const at = open != null ? vis.indexOf(open) : -1;
  const color = (k: string) => groups[k]?.[1] ?? "#4f7a5d";
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Pill on={g === "all"} onClick={() => setG("all")}>
          All groups
        </Pill>
        {Object.entries(groups).map(([k, [label, c]]) => (
          <Pill key={k} on={g === k} onClick={() => setG(k)} color={c}>
            {label}
          </Pill>
        ))}
      </div>
      {Object.keys(groups)
        .filter((k) => g === "all" || g === k)
        .map((k) => {
          const items = vis.filter((i) => d.FIG[i][1] === k);
          if (!items.length) return null;
          return (
            <Group key={k} title={groups[k][0]} years={`${items.length} people`} color={color(k)}>
              {items.map((i) => (
                <Box key={i} color={color(k)} top={d.FIG[i][2]} name={d.FIG[i][0]} hide={hide} onClick={() => setOpen(i)} label={`Details for ${d.FIG[i][0]}`} />
              ))}
            </Group>
          );
        })}
      {f && (
        <Dialog
          title={f[0]}
          color={color(f[1])}
          onClose={() => setOpen(null)}
          footer={
            <>
              <Pill onClick={() => at > 0 && setOpen(vis[at - 1])}>← {at > 0 ? d.FIG[vis[at - 1]][0] : "Start"}</Pill>
              <Pill onClick={() => at < vis.length - 1 && setOpen(vis[at + 1])}>{at < vis.length - 1 ? d.FIG[vis[at + 1]][0] : "End"} →</Pill>
            </>
          }
        >
          <p className="text-xs font-bold uppercase tracking-wider text-mute">{groups[f[1]]?.[0]}</p>
          <h2 className="font-display text-3xl text-ink">{f[0]}</h2>
          <p className="text-lg italic text-mute">{f[2]}</p>
          <blockquote className="my-4 border-l-4 border-butter pl-3 text-ink">{f[3]}</blockquote>
          {(f[4] ?? []).length > 0 && (
            <>
              <h4 className="mb-2 font-bold text-ink">What the chapters say</h4>
              <ul className="list-disc space-y-1.5 pl-5 text-ink">
                {f[4]!.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}
