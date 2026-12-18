import type { Chapter, CountryData, HistoryMeta } from "./types";

/**
 * "Key dates, figures and terms in this chapter": the same extraction as the
 * original page. Dates come from each sentence that contains one; figures and
 * terms from the bold spans, sorted by a few name rules, plus people from the
 * period's key-figures list who are named in the chapter.
 */
export interface KeyFacts {
  dates: [string, string][];
  figures: [string, string][];
  terms: string[];
}

const SKIP_NAMES = new Set("henry william edward charles james george john thomas elizabeth richard mary queen king duke earl lord sir lady saint the of and de".split(" "));
const escRx = (z: string) => z.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function makeKeyFacts(meta: HistoryMeta, d: CountryData) {
  const STOP = new RegExp(meta.KF.STOP, "i");
  const TITLE = new RegExp(meta.KF.TITLE);
  const NOTP = new Set(meta.KF.NOTP);
  const NOTF = new Set(meta.KF.NOTF);
  const KR_WHOLE = new RegExp(`^(?:${meta.KR_SRC})$`);
  const figNames = new Set<string>();
  for (const f of d.FIG) {
    figNames.add(f[0].toLowerCase());
    for (const w of f[0].split(/[\s,()]+/)) {
      const l = w.toLowerCase();
      if (w.length >= 4 && /^[A-Z]/.test(w) && !SKIP_NAMES.has(l) && !/^[ivx]+$/.test(l)) figNames.add(l);
    }
  }

  /** 'x' = skip (a date), 'f' = figure, 't' = term */
  const kind = (sp: string): "x" | "f" | "t" => {
    const m = KR_WHOLE.exec(sp);
    if (m && m[1]) return "x";
    if (m && m[3]) return "t";
    if (m && m[2]) return "f";
    const w = sp.split(/\s+/);
    const first = w[0].toLowerCase().replace(/[^a-z]/g, "");
    const last = w[w.length - 1].toLowerCase().replace(/[^a-z]/g, "");
    if (/\d/.test(sp) || NOTF.has(first)) return "t";
    if (TITLE.test(sp) && /^[A-Z]/.test(sp) && !NOTP.has(last)) return "f";
    if (figNames.has(sp.toLowerCase()) || w.some((x) => figNames.has(x.toLowerCase().replace(/[^a-zé’']/g, "")) && /^[A-Z]/.test(x)))
      return NOTP.has(last) ? "t" : "f";
    if (
      w.length >= 2 &&
      w.length <= 4 &&
      w.every((x) => /^(?:[A-Z][A-Za-zé’'.\-]*|of|de|van|von|ap|ibn|le|la|du|the)$/.test(x)) &&
      !NOTP.has(last) &&
      w[0] !== "The"
    )
      return "f";
    return "t";
  };

  const cache = new Map<number, KeyFacts>();

  /** the figures list range of the chapter's period */
  const figureRange = (n: number): [number, number] => {
    if (!d.NB) return [0, d.FIG.length];
    const b = d.NB.n;
    const per = n < b[0] ? 0 : n < b[1] ? 1 : n < b[2] ? 2 : n < b[3] ? 3 : 4;
    return [per === 0 ? 0 : d.NB.f[per - 1], per < 4 ? d.NB.f[per] : d.FIG.length];
  };

  return function keyFacts(e: Chapter, n: number): KeyFacts {
    const hit = cache.get(n);
    if (hit) return hit;
    const dates: [string, string][] = [];
    const figures: [string, string][] = [];
    const terms: string[] = [];
    const seenD = new Set<string>();
    const seenF = new Set<string>();
    const seenT = new Set<string>();
    const dre = new RegExp(meta.KR_DATE_SRC, "g");
    let all = "";
    for (const [k, x] of e.i) {
      if (k === "h") continue;
      const plain = x.replace(/\*\*/g, "");
      all += " " + plain;
      for (const sen of plain.match(/[^.!?]+(?:[.!?]+["”’)]*|$)\s*/g) ?? [plain]) {
        const ds: string[] = [];
        dre.lastIndex = 0;
        let dm: RegExpExecArray | null;
        while ((dm = dre.exec(sen))) if (!ds.includes(dm[0])) ds.push(dm[0]);
        if (!ds.length) continue;
        let t = sen.replace(/\s+/g, " ").trim();
        if (seenD.has(t)) continue;
        seenD.add(t);
        if (t.length > 170) {
          const i = Math.max(0, t.indexOf(ds[0]));
          let a = Math.max(0, i - 70);
          let b = Math.min(t.length, i + 100);
          if (a > 0) a = t.indexOf(" ", a) + 1 || a;
          const c = t.lastIndexOf(" ", b);
          if (c > a && b < t.length) b = c;
          t = (a > 0 ? "… " : "") + t.slice(a, b) + (b < t.length ? " …" : "");
        }
        dates.push([ds.slice(0, 3).join(" · "), t]);
      }
      const re = /\*\*(.+?)\*\*/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(x))) {
        const sp = m[1].trim();
        if (/[:.?!,;]$/.test(sp) || sp.length < 3 || sp.length > 60 || STOP.test(sp)) continue;
        const kd = kind(sp);
        const key = sp.toLowerCase();
        if (kd === "x") continue;
        if (kd === "f") {
          if (!seenF.has(key)) {
            seenF.add(key);
            figures.push([sp, ""]);
          }
        } else if (!seenT.has(key)) {
          seenT.add(key);
          terms.push(sp);
        }
      }
    }
    const [f0, f1] = figureRange(n);
    for (let i = f0; i < f1; i++) {
      const f = d.FIG[i];
      const nm = f[0];
      const toks = nm.split(/[\s,()]+/).filter((w) => w.length >= 5 && /^[A-Z]/.test(w) && !/^(Henry|William|Edward|Charles|James|George|Thomas|Elizabeth|Richard|Queen|Duke|Earl)$/.test(w));
      const named =
        new RegExp(`\\b${escRx(nm)}(?![A-Za-z])`).test(all) ||
        (toks.length > 0 && !/\b(of|de|ap|the)\b/.test(nm) && new RegExp(`\\b${escRx(toks[toks.length - 1])}\\b`).test(all));
      if (
        named &&
        !seenF.has(nm.toLowerCase()) &&
        !figures.some((z) => z[0].toLowerCase().split(/\s+/).some((w) => w.length >= 5 && nm.toLowerCase().includes(w)))
      ) {
        seenF.add(nm.toLowerCase());
        figures.push([nm, f[3]]);
      }
    }
    const out = { dates, figures, terms };
    cache.set(n, out);
    return out;
  };
}
