// All-ages filter for the Country Studies data (the app's rule: no alcohol,
// drug or tobacco content). Applied by extract.cjs every time the data is
// regenerated, so a new copy of the source page can't bring them back.
//
// 1. Rewrites keep the history where a neutral wording is accurate
//    (the Opium Wars are also called the Anglo-Chinese Wars).
// 2. Any sentence still naming a banned word is removed; a list item
//    (quiz question, flashcard, pair, term, event) that still does is dropped.
// 3. assertClean() fails the extraction if anything is left.

const BANNED =
  /\b(opium|tobacco|gin|alcohol\w*|beer|ales?|alehouses?|wine|whisk(?:e)?y|rum|brandy|drunk\w*|drinking|liquor|tavern\w*|pubs?|brew(?:er|ery|eries|ing)|drugs?|addict\w*|smok(?:er|ers|ed|ing)|cigar\w*|narcotic\w*|cocaine|heroin|cannabis|intoxicat\w*|prohibition)\b/i;

const REWRITES = [
  [/\bFirst Opium War\b/g, "First Anglo-Chinese War"],
  [/\bSecond Opium War\b/g, "Second Anglo-Chinese War"],
  [/\bOpium Wars\b/g, "Anglo-Chinese Wars"],
  [/\bOpium War\b/g, "Anglo-Chinese War"],
  [/\bBirmingham pub bombings\b/g, "Birmingham bombings"],
  [/\bbombed pubs in Birmingham\b/g, "bombed Birmingham"],
  [/\bin beer barrels\b/g, "in barrels"],
  [/\bwith taverns, debating clubs\b/g, "with debating clubs"],
  [/\bthe buying of rounds in pubs, /g, ""],
  [/\bgrew tobacco, which saved it\b/g, "grew a cash crop, which saved it"],
  [/\bsugar, tobacco and cotton\b/g, "sugar and cotton"],
  [/\(tobacco, sugar\)/g, "(sugar)"],
  [/\bSilver, tobacco and pelts\b/g, "Silver and pelts"],
  [/\bgrew tobacco and then\b/g, "grew cash crops and then"],
  [/\bbread and wine become\b/g, "the bread of the Mass becomes"],
  // sentences that only made sense next to a removed one
  [/When China destroyed 20,000 crates at Guangzhou \(May 1839\), Britain went to war\./g, "After a trade dispute with China came to a head at Guangzhou in May 1839, Britain went to war."],
  [/At first Spaniards thought it proved savagery[^.]*\.\s*Imports were large only from the [^.]*\.\s*/g, ""],
  // Columbian Exchange diagram (US): swap the tobacco box for another New World crop
  [/<b>Tobacco<\/b><span>Unknown in Europe before 1492; the first global commodity<\/span>/g, "<b>Maize and potatoes</b><span>New World crops that came to feed much of Europe</span>"],
];

const rewrite = (s) => REWRITES.reduce((t, [re, to]) => t.replace(re, to), s);
const banned = (s) => BANNED.test(s);

/** rewrite, then drop sentences that still name a banned word ("" if none left) */
function cleanProse(text) {
  const t = rewrite(text);
  if (!banned(t)) return t;
  const sentences = t.match(/[^.!?]+(?:[.!?]+["”’)*]*|$)\s*/g) ?? [t];
  return sentences
    .filter((s) => !banned(s))
    .join("")
    .trim();
}

/** rewrite a short field; null if it still names a banned word */
function cleanField(text) {
  const t = rewrite(text);
  return banned(t) ? null : t;
}

const report = {};
const count = (k) => (report[k] = (report[k] || 0) + 1);

/** keep a tuple only if every string field is clean (after rewrites) */
function cleanTuple(tuple, label) {
  // only string fields can fail; other fields (a pair's year may be null) pass through
  const out = tuple.map((x) => (typeof x === "string" ? cleanField(x) : x));
  if (tuple.some((x, i) => typeof x === "string" && out[i] === null)) {
    count(label + " dropped");
    return null;
  }
  return out;
}

function cleanNotes(notes) {
  return notes.map((ch) => ({
    t: rewrite(ch.t),
    i: ch.i
      .map(([k, x]) => {
        const c = k === "h" ? cleanField(x) : cleanProse(x);
        if (c !== x) count(c ? "note sentence removed or reworded" : "note item removed");
        return c ? [k, c] : null;
      })
      .filter(Boolean),
  }));
}

/** period of item i under the original bounds (0..4) */
function periodOf(bounds, i) {
  const e = bounds[3] == null ? Infinity : bounds[3];
  return i < bounds[0] ? 0 : i < bounds[1] ? 1 : i < bounds[2] ? 2 : i < e ? 3 : 4;
}

/** filter a period-ordered list and recount its period bounds */
function cleanList(list, bounds, clean, label) {
  const kept = [];
  const per = [0, 0, 0, 0, 0];
  list.forEach((x, i) => {
    const c = clean(x);
    if (!c) return count(label + " dropped");
    kept.push(c);
    if (bounds) per[periodOf(bounds, i)]++;
  });
  if (!bounds) return { list: kept, bounds };
  const cum = [];
  per.slice(0, 4).reduce((a, n) => (cum.push(a + n), a + n), 0);
  return { list: kept, bounds: cum };
}

function cleanCountry(d) {
  const nb = d.NB ? { ...d.NB } : undefined;
  const notes = cleanNotes(d.NOTES);
  const fig = cleanList(d.FIG, nb && nb.f, (f) => {
    const head = cleanTuple(f.slice(0, 4), "figure");
    if (!head) return null;
    return f.length > 4 ? [...head, (f[4] || []).map(cleanProse).filter(Boolean)] : head;
  }, "figure");
  const cards = cleanList(d.CARDS, nb && nb.c, (c) => cleanTuple(c, "card"), "card");
  const qs = cleanList(d.QS, nb && nb.q, (q) => cleanTuple(q, "question"), "question");
  const ct = cleanList(d.CT, nb && nb.t, (c) => {
    const head = cleanTuple(c.slice(0, 2), "prompt");
    if (!head) return null;
    const pts = c[2].map(cleanProse).filter(Boolean);
    return pts.length ? [...head, pts] : null;
  }, "prompt");
  if (nb) Object.assign(nb, { f: fig.bounds, c: cards.bounds, q: qs.bounds, t: ct.bounds });
  const hero = Object.fromEntries(Object.entries(d.HERO).map(([k, v]) => [k, v.map(cleanProse)]));
  const dgs = d.DGS.map((h) => {
    const r = rewrite(h);
    if (banned(r.replace(/<[^>]+>/g, " "))) throw new Error("diagram still names a banned word: " + r.slice(0, 120));
    return r;
  });
  return {
    ...d,
    NOTES: notes,
    TL: d.TL.map((t) => cleanTuple(t, "timeline event")).filter(Boolean),
    FIG: fig.list,
    CARDS: cards.list,
    QS: qs.list,
    CT: ct.list,
    GLOSS: d.GLOSS.map((g) => cleanTuple(g, "glossary term")).filter(Boolean),
    BANK: d.BANK.map((b) => cleanTuple(b, "olympiad pair")).filter(Boolean),
    DGS: dgs,
    HERO: hero,
    ...(nb ? { NB: nb } : {}),
  };
}

function cleanDrills(dr) {
  const lines = (a) => (a || []).map(cleanProse).filter(Boolean);
  return {
    ...dr,
    MON: dr.MON.map((m) => ({
      ...m,
      motto: m.motto && cleanProse(m.motto),
      achievements: lines(m.achievements),
      tags: (m.tags || []).filter((t) => cleanField(t)),
      controversy: m.controversy && cleanProse(m.controversy),
    })),
    PM: dr.PM.map((p) => ({ ...p, e: lines(p.e), k: (p.k || []).filter((t) => cleanField(t)), c: p.c && cleanProse(p.c), q: p.q && cleanProse(p.q) })),
  };
}

/** throws if any string anywhere still names a banned word */
function assertClean(obj, where) {
  const walk = (x, path) => {
    if (typeof x === "string") {
      const plain = x.replace(/<[^>]+>/g, " ");
      if (banned(plain)) throw new Error(`${where}${path}: still names a banned word: “${plain.slice(0, 140)}”`);
    } else if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${path}[${i}]`));
    else if (x && typeof x === "object") Object.entries(x).forEach(([k, y]) => walk(y, `${path}.${k}`));
  };
  walk(obj, "");
}

module.exports = { BANNED, cleanCountry, cleanDrills, assertClean, report };
