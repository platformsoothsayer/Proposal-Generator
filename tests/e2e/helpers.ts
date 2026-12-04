import { expect, type Page } from "@playwright/test";
import { PDFParse } from "pdf-parse";

export async function switchRole(page: Page, role: string) {
  await page.getByTestId("role-switcher").click();
  await page.getByTestId(`role-${role}`).click();
  await expect(page.getByTestId("role-switcher")).toBeVisible();
}

/** Clicks Next and waits for the wizard to reach the following step (robust over a real network). */
export async function next(page: Page) {
  const current = Number(new URL(page.url()).searchParams.get("step") ?? 1);
  await page.getByTestId("next").click();
  await page.waitForURL((u) => Number(u.searchParams.get("step")) === current + 1);
  await expect(page.getByTestId(`step-${current + 1}`)).toHaveAttribute("aria-current", "step");
}

/** Collects console errors and page errors for the whole test. */
export function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/** Clicks a download link and returns the PDF text. */
export async function downloadPdfText(page: Page, testId: string): Promise<{ text: string; name: string; path: string }> {
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId(testId).click()]);
  const path = await download.path();
  const fs = await import("node:fs/promises");
  const data = await fs.readFile(path!);
  const parser = new PDFParse({ data });
  const result = await parser.getText();
  await parser.destroy();
  return { text: result.text, name: download.suggestedFilename(), path: path! };
}

/** Arabic text extracted from PDFs can come back in presentation forms. Normalize before comparing. */
export function normalizeArabic(s: string): string {
  return s.normalize("NFKC").replace(/[‎‏‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ");
}

/**
 * pdf.js extracts right-to-left text in visual order, so Arabic words can come back reversed.
 * Accept the word in logical or visual order, ignoring spaces inserted between glyph runs.
 */
export function containsArabicWord(text: string, word: string): boolean {
  const flat = normalizeArabic(text).replace(/\s+/g, "");
  return flat.includes(word) || flat.includes([...word].reverse().join(""));
}

/** Poppler's pdftotext extracts right-to-left text in logical order, which pdf.js does not. */
export async function pdftotext(path: string): Promise<string> {
  const { execFile } = await import("node:child_process");
  return new Promise((resolve, reject) => execFile("pdftotext", ["-enc", "UTF-8", path, "-"], { maxBuffer: 20 * 1024 * 1024 }, (err, out) => (err ? reject(err) : resolve(out))));
}
