import { describe, expect, it } from "vitest";
import en from "@/i18n/en.json";
import ar from "@/i18n/ar.json";
import { flattenKeys, translate } from "@/i18n";
import { CATALOG, CLAUSES } from "@/lib/data";

function leaves(obj: unknown, prefix = ""): [string, string][] {
  if (typeof obj === "string") return [[prefix, obj]];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
}

describe("i18n parity", () => {
  it("en.json and ar.json have identical keys", () => {
    const a = flattenKeys(en).sort();
    const b = flattenKeys(ar).sort();
    expect(a.filter((k) => !b.includes(k))).toEqual([]);
    expect(b.filter((k) => !a.includes(k))).toEqual([]);
  });
  it("every value is translated and keeps its placeholders", () => {
    const arMap = new Map(leaves(ar));
    for (const [k, v] of leaves(en)) {
      const t = arMap.get(k)!;
      expect(t, k).toBeTruthy();
      const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      expect(ph(t), k).toEqual(ph(v));
    }
  });
  it("translate fills placeholders", () => {
    expect(translate("en", "footer.page", { page: 1, total: 12 })).toBe("Page 1 of 12");
    expect(translate("ar", "common.currency")).toBe("د.ب");
  });
  it("clauses and catalog have Arabic for every English entry", () => {
    expect(CLAUSES.ar.clauses.map((c) => c.id)).toEqual(CLAUSES.en.clauses.map((c) => c.id));
    for (const c of CLAUSES.ar.clauses) expect(c.title && c.text, c.id).toBeTruthy();
    for (const [sku, it] of Object.entries(CATALOG.items)) {
      expect(it.nameAr, sku).toBeTruthy();
      if (it.description) expect(it.descriptionAr, sku).toBeTruthy();
    }
  });
});
