// Pulls the study data out of the Country Studies page by running its data code
// in an isolated VM (no DOM), then writes JSON for the app.
// usage (repo root): node tools/history/extract.cjs tools/history/source/quizzical-history-uk-us.html app/src/data/history
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const { cleanCountry, cleanDrills, assertClean, report } = require("./clean.cjs");
const [src, outDir] = process.argv.slice(2);
const html = fs.readFileSync(src, "utf8");
const a = html.indexOf("<script>"), b = html.lastIndexOf("</script>");
let js = html.slice(a + 8, b);
// stop before the router: everything after it wires up the DOM
const stop = js.indexOf("function route(){");
if (stop < 0) throw new Error("router not found");
js = js.slice(0, stop);
js += `
;({
  UKD: { NOTES: UKD.NOTES, TL: UKD.TL, FIG: UKD.FIG, CARDS: UKD.CARDS, QS: UKD.QS, CT: UKD.CT, DGS: UKD.DGS,
         GLOSS: UKD.GLOSS, BANK: UKD.BANK, ERAS: UKD.ERAS, DGM: UKD.DGM, PL: UKD.PL, PY: UKD.PY, PC2: UKD.PC2,
         HERO: UKD.HERO, NB: UKD.NB },
  USD, US, USG, DGS_U, MON, DYN, PM, PMG, UGOV,
  CATN, FCAT, OMODES, GP,
  KR_SRC: KR.source, KR_DATE_SRC,
  KF: { STOP: KF_STOP.source, TITLE: KF_TITLE.source, NOTP: [...KF_NOTP], NOTF: [...KF_NOTF] },
})`;
const store = {};
const el = () => ({ innerHTML: "", classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, style: { setProperty() {} } });
const ctx = {
  console,
  document: { querySelector: el, querySelectorAll: () => [], addEventListener() {}, body: el(), activeElement: null },
  localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) },
  window: { addEventListener() {}, scrollY: 0, scrollTo() {} },
  location: { hash: "" },
  history: { replaceState() {}, pushState() {} },
};
vm.createContext(ctx);
const out = vm.runInContext(js, ctx, { timeout: 20000 });
fs.mkdirSync(outDir, { recursive: true });
const write = (name, obj) => {
  const s = JSON.stringify(obj);
  fs.writeFileSync(path.join(outDir, name), s);
  console.log(name, (s.length / 1024).toFixed(0) + " KB");
};
// all-ages filter (tools/history/clean.cjs): no alcohol, drug or tobacco content
const uk = cleanCountry(out.UKD);
const us = { ...cleanCountry(out.USD), GROUPS: out.USG };
const drills = cleanDrills({ MON: out.MON, DYN: out.DYN, PM: out.PM, PMG: out.PMG, UGOV: out.UGOV });
assertClean(uk, "uk");
assertClean(us, "us");
assertClean(drills, "drills");
console.log("all-ages filter:", JSON.stringify(report));
write("uk.json", uk);
write("us.json", us);
write("drills.json", drills);
write("meta.json", { CATN: out.CATN, FCAT: out.FCAT, OMODES: out.OMODES, GP: out.GP, KR_SRC: out.KR_SRC, KR_DATE_SRC: out.KR_DATE_SRC, KF: out.KF });
const u = uk;
console.log("UK: notes", u.NOTES.length, "timeline", u.TL.length, "figures", u.FIG.length, "cards", u.CARDS.length,
  "questions", u.QS.length, "prompts", u.CT.length, "diagrams", u.DGS.length, "glossary", u.GLOSS.length, "olympiad", u.BANK.length, "NB", JSON.stringify(u.NB));
console.log("drills: monarchs", out.MON.length, "PMs", out.PM.length);
