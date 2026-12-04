import en from "./en.json";
import ar from "./ar.json";
import type { Lang } from "@/lib/engine/types";

export type Dict = typeof en;
export const DICTS: Record<Lang, Dict> = { en, ar: ar as Dict };

/** Looks up a dotted key and fills {placeholders}. Missing keys return the key, which tests catch. */
export function translate(lang: Lang, key: string, params: Record<string, string | number> = {}): string {
  let node: unknown = DICTS[lang];
  for (const part of key.split(".")) {
    if (node && typeof node === "object" && part in (node as Record<string, unknown>)) node = (node as Record<string, unknown>)[part];
    else return key;
  }
  if (typeof node !== "string") return key;
  return node.replace(/\{(\w+)\}/g, (_, k: string) => (k in params ? String(params[k]) : `{${k}}`));
}

export function makeT(lang: Lang) {
  return (key: string, params?: Record<string, string | number>) => translate(lang, key, params);
}

export function flattenKeys(obj: unknown, prefix = ""): string[] {
  if (!obj || typeof obj !== "object") return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => flattenKeys(v, prefix ? `${prefix}.${k}` : k));
}
