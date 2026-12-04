import { ACCOUNTS } from "../crm/data";
import type { AccountMatch } from "./schema";

const SUFFIXES = /\b(w\.?l\.?l\.?|b\.?s\.?c\.?|\(c\)|s\.?p\.?c\.?|co\.?|ltd\.?)\b/gi;
const AR_SUFFIXES = /(ذ\.م\.م|ش\.م\.ب\.?|\(مقفلة\)|ش\.ش\.و)/g;

export function normalizeEn(s: string): string[] {
  return s.toLowerCase().replace(SUFFIXES, " ").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !["and", "the"].includes(w));
}

export function normalizeAr(s: string): string[] {
  return s
    .replace(AR_SUFFIXES, " ")
    .replace(/[ً-ْ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/[^؀-ۿ ]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

/**
 * Fuzzy match of the email text against CRM legal names (English and Arabic).
 * Score is the share of name tokens found in the email. Matches below 0.6 are rejected.
 */
export function matchAccount(text: string): AccountMatch | null {
  const enTokens = new Set(normalizeEn(text));
  const arText = normalizeAr(text).join(" ");
  let best: AccountMatch | null = null;
  for (const a of ACCOUNTS) {
    const candidates: { score: number; phrase: string }[] = [];
    const en = normalizeEn(a.legalName);
    if (en.length) {
      const hits = en.filter((t) => enTokens.has(t));
      candidates.push({ score: hits.length / en.length, phrase: a.shortName });
    }
    if (a.legalNameAr) {
      const ar = normalizeAr(a.legalNameAr);
      const hits = ar.filter((t) => arText.includes(t));
      candidates.push({ score: ar.length ? hits.length / ar.length : 0, phrase: ar.join(" ") });
    }
    for (const c of candidates) {
      if (!best || c.score > best.score) best = { accountId: a.id, legalName: a.legalName, score: Math.round(c.score * 100) / 100, phrase: findPhrase(text, c.phrase) };
    }
  }
  return best && best.score >= 0.6 ? best : null;
}

function findPhrase(text: string, phrase: string): string {
  const idx = text.toLowerCase().indexOf(phrase.toLowerCase());
  if (idx >= 0) return text.slice(idx, idx + phrase.length);
  const first = phrase.split(" ")[0];
  const i2 = text.indexOf(first);
  return i2 >= 0 ? text.slice(i2, Math.min(text.length, i2 + phrase.length + 6)).trim() : phrase;
}
