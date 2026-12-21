/**
 * Turns note text into styled pieces: **bold** facts, and the page's keyword
 * highlights (dates, people, events and terms, numbers), plus search matches.
 * Pure data out, so the component stays a simple map and nothing is injected
 * as HTML.
 */
export type Hl = "date" | "person" | "event" | "number";
export interface Piece {
  text: string;
  bold?: boolean;
  hl?: Hl;
  match?: boolean;
}

export function makeHighlighter(krSource: string) {
  const KR = new RegExp(krSource, "g");

  /** keyword highlights inside one run of text */
  const keywords = (text: string, bold: boolean): Piece[] => {
    const out: Piece[] = [];
    let last = 0;
    KR.lastIndex = 0;
    for (const m of text.matchAll(KR)) {
      if (!m[0]) continue;
      const at = m.index ?? 0;
      if (at > last) out.push({ text: text.slice(last, at), bold });
      out.push({ text: m[0], bold, hl: m[1] ? "date" : m[2] ? "person" : m[3] ? "event" : "number" });
      last = at + m[0].length;
    }
    if (last < text.length) out.push({ text: text.slice(last), bold });
    return out;
  };

  /** split pieces further where the search query matches (case ignored) */
  const withMatches = (pieces: Piece[], query: string): Piece[] => {
    const q = query.trim().toLowerCase();
    if (!q) return pieces;
    const out: Piece[] = [];
    for (const p of pieces) {
      const lower = p.text.toLowerCase();
      let from = 0;
      let at = lower.indexOf(q);
      if (at < 0) {
        out.push(p);
        continue;
      }
      while (at >= 0) {
        if (at > from) out.push({ ...p, text: p.text.slice(from, at) });
        out.push({ ...p, text: p.text.slice(at, at + q.length), match: true });
        from = at + q.length;
        at = lower.indexOf(q, from);
      }
      if (from < p.text.length) out.push({ ...p, text: p.text.slice(from) });
    }
    return out;
  };

  return function rich(text: string, query = "", highlight = true): Piece[] {
    const pieces: Piece[] = [];
    text.split("**").forEach((run, i) => {
      if (!run) return;
      const bold = i % 2 === 1;
      if (highlight) pieces.push(...keywords(run, bold));
      else pieces.push({ text: run, bold });
    });
    return withMatches(pieces, query);
  };
}

/** "Label: rest" points show the label in bold. */
export function splitLabel(text: string): [string, string] | null {
  const m = text.match(/^([^:]{1,70}):\s([\s\S]*)$/);
  return m ? [`${m[1]}:`, m[2]] : null;
}
