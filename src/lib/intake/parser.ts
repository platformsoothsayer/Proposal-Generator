import { matchAccount } from "./match";
import { parseArabic } from "./parser.ar";
import { parseEnglish } from "./parser.en";
import type { Extraction } from "./schema";

export function detectLanguage(text: string): "en" | "ar" {
  const ar = (text.match(/[؀-ۿ]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return ar > latin ? "ar" : "en";
}

/** The default intake engine. Deterministic: same email, same result. */
export function extractWithRules(text: string): Extraction {
  const language = detectLanguage(text);
  const { config, fields } = language === "ar" ? parseArabic(text) : parseEnglish(text);
  const account = matchAccount(text);
  if (account) fields.unshift({ key: "account", label: "CRM account", value: account.legalName, confidence: Math.min(0.99, account.score), phrase: account.phrase });
  return { engine: "rules", engineNote: "Extracted by rules engine", language, account, config, fields };
}
