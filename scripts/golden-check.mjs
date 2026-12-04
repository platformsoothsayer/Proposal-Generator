// Renders the three scenario proposals through /api/pdf (local or production) and checks the PDF text.
// Usage: BASE_URL=https://... node scripts/golden-check.mjs [outDir]
// Requires poppler's pdftotext (and pdftoppm for page images).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const base = process.env.BASE_URL ?? "http://localhost:3100";
const out = path.resolve(process.argv[2] ?? "golden-out");
mkdirSync(out, { recursive: true });
execFileSync("npx", ["tsx", "scripts/make-snapshots.ts", out], { stdio: "inherit" });

const GOLDEN = {
  A: ["855.000", "128.250", "1,185.250", "35.558", "1,149.692", "114.969", "1,264.661", "40.000", "4.000", "41,428.912", "4,142.884", "45,571.796", "Tylos Crest Capital"],
  B: ["702.000", "3,510.000", "180.000", "261.000", "382.500", "175.000", "75.000", "-45.045", "4,648.455", "357.476", "4,290.979", "429.098", "4,720.077", "1,120.000", "112.000", "155,595.244", "15,559.528", "171,154.772", "Qalali Medical Centers"],
  C: ["1,377.500", "206.625", "35.000", "6.175", "185.250", "30.000", "1,834.375", "91.719", "1,742.656", "174.266", "1,916.922", "230.000", "23.000", "42,053.744", "4,205.384", "46,259.128", "Sadaf Coast Hotels and Residences"],
};
const AR_NAMES = { A: "تايلوس كرست كابيتال", B: "مراكز قلالي الطبية", C: "فنادق ومساكن ساحل الصدف" };
/** Arabic text extraction can reorder letters around ligatures (lam-alef). Compare each word as a letter multiset. */
function arabicPresent(text, phrase) {
  const clean = (x) => x.normalize("NFKC").replace(/[\u064B-\u0652\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  const key = (w) => [...clean(w).replace(/\s+/g, "")].sort().join("");
  const tokens = clean(text).split(/\s+/).filter(Boolean);
  const cands = new Set([...tokens, ...tokens.slice(1).map((t, i) => tokens[i] + t)].map(key));
  return phrase.split(" ").every((w) => cands.has(key(w)));
}
let failed = 0;
const timings = [];
for (const k of ["A", "B", "C"]) {
  const { snapshot, fingerprint } = JSON.parse(readFileSync(path.join(out, `${k}.json`), "utf8"));
  for (const lang of ["en", "ar"]) {
    const t0 = Date.now();
    const res = await fetch(`${base}/api/pdf`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ snapshot, fingerprint, lang }) });
    const ms = Date.now() - t0;
    if (!res.ok) {
      console.error(`${k} ${lang}: HTTP ${res.status} ${await res.text()}`);
      failed++;
      continue;
    }
    timings.push({ k, lang, ms, server: res.headers.get("x-render-ms") });
    const file = path.join(out, `${k}-${lang}.pdf`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    const text = execFileSync("pdftotext", ["-layout", "-enc", "UTF-8", file, "-"]).toString();
    writeFileSync(file.replace(/\.pdf$/, ".txt"), text);
    const pages = Number(/Pages:\s+(\d+)/.exec(execFileSync("pdfinfo", [file]).toString())?.[1]);
    const expected = lang === "en" ? GOLDEN[k] : GOLDEN[k].filter((g) => /\d/.test(g)).concat(AR_NAMES[k]);
    const missing = expected.filter((g) => (/[\u0600-\u06FF]/.test(g) ? !arabicPresent(text, g) : !text.normalize("NFKC").includes(g)));
    const fp = fingerprint.slice(0, 16);
    if (!text.includes(fp)) missing.push(`fingerprint ${fp}`);
    if (!text.includes("KT-TPL-STD 3.2")) missing.push("template version");
    if (lang === "en") {
      if (!text.includes(`Page 1 of ${pages}`)) missing.push("page numbering");
      if (!text.includes("Demonstration document. Illustrative prices.")) missing.push("demo footer");
      const bad = text.split("\n").filter((l) => /[–—;]/.test(l));
      if (bad.length) missing.push(`style: ${bad.length} line(s) with dash or semicolon: ${bad[0].trim()}`);
    }
    if (missing.length) {
      failed++;
      console.error(`FAIL ${k} ${lang}: missing ${missing.join(" | ")}`);
    } else {
      console.log(`ok   ${k} ${lang}: ${pages} pages, ${ms} ms (server ${res.headers.get("x-render-ms")} ms), fingerprint ${fp}`);
    }
    try {
      execFileSync("pdftoppm", ["-r", "60", "-png", file, file.replace(/\.pdf$/, "")]);
    } catch {
      /* page images are optional */
    }
  }
}
writeFileSync(path.join(out, "timings.json"), JSON.stringify(timings, null, 2));
if (failed) {
  console.error(`${failed} check(s) failed`);
  process.exit(1);
}
console.log(`All golden totals found in the English and Arabic PDFs from ${base}. Output in ${out}`);
