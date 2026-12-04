import fs from "node:fs/promises";
import path from "node:path";
import type { Browser } from "puppeteer-core";
import type { Lang, Snapshot } from "@/lib/engine/types";

const FONT_FILES: { family: string; weight: number; file: string }[] = [
  { family: "IBM Plex Sans", weight: 400, file: "ibm-plex-sans-latin-400-normal.woff2" },
  { family: "IBM Plex Sans", weight: 500, file: "ibm-plex-sans-latin-500-normal.woff2" },
  { family: "IBM Plex Sans", weight: 600, file: "ibm-plex-sans-latin-600-normal.woff2" },
  { family: "IBM Plex Sans", weight: 700, file: "ibm-plex-sans-latin-700-normal.woff2" },
  { family: "IBM Plex Sans Arabic", weight: 400, file: "ibm-plex-sans-arabic-arabic-400-normal.woff2" },
  { family: "IBM Plex Sans Arabic", weight: 500, file: "ibm-plex-sans-arabic-arabic-500-normal.woff2" },
  { family: "IBM Plex Sans Arabic", weight: 600, file: "ibm-plex-sans-arabic-arabic-600-normal.woff2" },
  { family: "IBM Plex Sans Arabic", weight: 700, file: "ibm-plex-sans-arabic-arabic-700-normal.woff2" },
  { family: "IBM Plex Mono", weight: 400, file: "ibm-plex-mono-latin-400-normal.woff2" },
  { family: "IBM Plex Mono", weight: 500, file: "ibm-plex-mono-latin-500-normal.woff2" },
];
const ARABIC_RANGE = "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0898-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC";

const root = process.cwd();
const assets: { fonts?: Map<string, string>; css?: string } = {};

async function fontData(): Promise<Map<string, string>> {
  if (assets.fonts) return assets.fonts;
  const map = new Map<string, string>();
  for (const f of FONT_FILES) map.set(f.file, (await fs.readFile(path.join(root, "src/pdf/fonts", f.file))).toString("base64"));
  assets.fonts = map;
  return map;
}

/** @font-face rules with the fonts embedded as base64 data URIs, so rendering needs no network or system fonts. */
export async function fontFaceCss(filter: (f: (typeof FONT_FILES)[number]) => boolean = () => true): Promise<string> {
  const data = await fontData();
  return FONT_FILES.filter(filter)
    .map((f) => `@font-face{font-family:'${f.family}';font-weight:${f.weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${data.get(f.file)}) format('woff2');${f.family.includes("Arabic") ? `unicode-range:${ARABIC_RANGE};` : ""}}`)
    .join("\n");
}

async function documentCss(): Promise<string> {
  if (assets.css) return assets.css;
  const [tokens, print] = await Promise.all([fs.readFile(path.join(root, "src/brand/tokens.css"), "utf8"), fs.readFile(path.join(root, "src/pdf/print.css"), "utf8")]);
  assets.css = `${tokens}\n${print}\nhtml,body{margin:0;padding:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}`;
  return assets.css;
}

let browserPromise: Promise<Browser> | null = null;

async function launch(): Promise<Browser> {
  const puppeteer = (await import("puppeteer-core")).default;
  const onServerless = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (onServerless) {
    const chromium = (await import("@sparticuz/chromium")).default;
    chromium.setGraphicsMode = false;
    return puppeteer.launch({
      args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
      executablePath: await chromium.executablePath(),
      headless: "shell",
      defaultViewport: { width: 1240, height: 1754 },
    });
  }
  const executablePath = process.env.CHROME_EXECUTABLE_PATH || (await findLocalChrome());
  if (!executablePath) throw new Error("No Chrome found. Set CHROME_EXECUTABLE_PATH to a local Chrome or Chromium binary.");
  return puppeteer.launch({ executablePath, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"] });
}

async function findLocalChrome(): Promise<string | null> {
  const candidates = [
    "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome",
    "/opt/pw-browsers/chromium/chrome-linux64/chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ];
  for (const c of candidates) {
    try {
      await fs.access(c);
      return c;
    } catch {
      /* try next */
    }
  }
  return null;
}

/** One browser per warm function instance, reused across requests. */
export async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null);
    if (b && b.connected) return b;
  }
  browserPromise = launch();
  return browserPromise;
}

export async function renderPdf(snapshot: Snapshot, lang: Lang, fingerprint: string): Promise<{ pdf: Uint8Array; ms: number }> {
  const started = Date.now();
  const [{ renderToStaticMarkup }, { ProposalDocument, footerTemplate }, React] = await Promise.all([import("react-dom/server"), import("./ProposalDocument"), import("react")]);
  const markup = renderToStaticMarkup(React.createElement(ProposalDocument, { snapshot, lang, fingerprint, mode: "print" }));
  const fonts = await fontFaceCss();
  const css = await documentCss();
  const html = `<!doctype html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${snapshot.ref} v${snapshot.version}</title><style>${fonts}\n${css}</style></head><body>${markup}</body></html>`;
  const footerFonts = await fontFaceCss((f) => f.weight === 400 && f.family !== "IBM Plex Mono");
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: "<span></span>",
      footerTemplate: footerTemplate(snapshot, lang, footerFonts),
      preferCSSPageSize: true,
      margin: { top: "20mm", right: "20mm", bottom: "22mm", left: "20mm" },
    });
    return { pdf, ms: Date.now() - started };
  } finally {
    await page.close().catch(() => undefined);
  }
}
