// Style check for user-facing text (section 21.3 of the brief).
// Scans i18n files, clause files, catalog descriptions, rules, CRM and help data, and string literals and JSX text in src.
// Fails on em dashes, en dashes and semicolons in user-facing text, British spellings and hype words.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const problems = [];
const BRITISH = /\b(organisation|organise|licence|modernisation|colour|behaviour|favour|optimis|analys(e|ing)|catalogue|centre|programme|cancelled_?x|travell|labelled_?x|whilst|utilis)/i;
const HYPE = /\b(revolutionary|seamless|seamlessly|cutting-edge|world-class|best-in-class|game-chang)/i;
const isArabic = (s) => /[؀-ۿ]/.test(s) && !/[A-Za-z]{4,}/.test(s.replace(/KT-[A-Z0-9-]+|SD-WAN|SIP|DDoS|IPv4|Mbps|Gbps|NOC|Trunk|DIA|VAT|BHD|PB-2026\.\d|KT-CL|KT-TPL-STD|kalaam|Kalaam/g, ""));

function check(where, text) {
  if (!text || typeof text !== "string") return;
  if (/[—–]/.test(text)) problems.push(`${where}: em or en dash in "${text.slice(0, 90)}"`);
  if (/[;؛]/.test(text)) problems.push(`${where}: semicolon in "${text.slice(0, 90)}"`);
  if (!isArabic(text)) {
    const b = BRITISH.exec(text);
    if (b) problems.push(`${where}: British spelling "${b[0]}" in "${text.slice(0, 90)}"`);
  }
  const h = HYPE.exec(text);
  if (h) problems.push(`${where}: hype word "${h[0]}"`);
}

function walkJson(file, node, p = "") {
  if (typeof node === "string") return check(`${file}:${p}`, node);
  if (Array.isArray(node)) return node.forEach((v, i) => walkJson(file, v, `${p}[${i}]`));
  if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) walkJson(file, v, p ? `${p}.${k}` : k);
}

for (const f of ["src/i18n/en.json", "src/i18n/ar.json", "data/clauses.en.json", "data/clauses.ar.json", "data/catalog.json", "data/rules.json", "data/templates.json", "data/readiness.json", "data/pricebook.json", "data/coverage.json", "data/crm/accounts.json", "data/crm/contacts.json", "data/crm/opportunities.json", "data/approval-matrix.json"]) {
  walkJson(f, JSON.parse(readFileSync(path.join(root, f), "utf8")));
}

// String literals and JSX text in the app source. Skips code-like strings (class names, CSS, paths, regex).
const SKIP_ATTRS = new Set(["className", "style", "d", "viewBox", "href", "src", "data-testid", "id", "htmlFor", "key", "type", "role", "transform", "fill", "stroke", "strokeDasharray", "dataKey", "stackId", "textAnchor", "direction", "lang", "dir", "inputMode", "accept", "rel", "target", "name", "value", "align", "side", "position"]);
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;/g, "'");
const cssOrHeader = (s) => /^';font-|^'?;?font-/.test(s) || /[a-z-]+:[^;]*;/i.test(s) || /^(inline|attachment);/.test(s) || /^&(amp|lt|gt|quot);$/.test(s) || /^[;'"),\s]*$/.test(s) || /format\('woff2'\)/.test(s);
const codeLike = (s) => cssOrHeader(s) || /^[a-z0-9_.:/@#\-[\]()%=!&|>*~^$?+ ]*$/i.test(s) && !/\s[a-z]+\s/i.test(s) ? true : /[{}]/.test(s) && /[:;]/.test(s);

function files(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|mts)$/.test(f) ? [p] : [];
  });
}
for (const file of files(path.join(root, "src"))) {
  const rel = path.relative(root, file);
  const src = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isJsxAttribute(node) && SKIP_ATTRS.has(node.name.getText())) return;
    if (ts.isCallExpression(node) && /^(cn|cva|clsx|require|import)$/.test(node.expression.getText())) return;
    if (ts.isRegularExpressionLiteral(node)) return;
    if (ts.isJsxText(node)) check(`${rel}:${src.getLineAndCharacterOfPosition(node.getStart()).line + 1}`, decode(node.getText().trim()));
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const text = node.text;
      if (text && !codeLike(text)) check(`${rel}:${src.getLineAndCharacterOfPosition(node.getStart()).line + 1}`, text);
    }
    ts.forEachChild(node, visit);
  };
  visit(src);
}

// Rendered document text, if a sample English PDF text file is provided: node scripts/style-check.mjs --pdf-text file.txt
const pdfArg = process.argv.indexOf("--pdf-text");
if (pdfArg > 0) {
  const t = readFileSync(process.argv[pdfArg + 1], "utf8");
  t.split("\n").forEach((line, i) => check(`pdf:${i + 1}`, line));
}

if (problems.length) {
  console.error(`Style check failed with ${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log("Style check passed: no em dashes, en dashes, semicolons, British spellings or hype words in user-facing text.");
