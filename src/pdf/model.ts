import { CATALOG, CLAUSES, PRICEBOOK, areaAr } from "@/lib/data";
import { longDate } from "@/lib/dates";
import { formatAmount, formatBp } from "@/lib/engine/money";
import type { Family, Lang, Snapshot } from "@/lib/engine/types";
import { makeT } from "@/i18n";

/**
 * In Arabic text, isolates left-to-right runs (numbers with units, phone numbers, percentages)
 * with Unicode isolates so they keep their order, for example "50 Mbps" and "+973 1610 0100".
 */
export function isolateLtr(s: string): string {
  return s.replace(/[+]?\d[\d\s.,]*(?:\s?(?:Mbps|Gbps|%))?|\d+%/g, (m) => {
    const trimmed = m.replace(/\s+$/, "");
    return `\u2066${trimmed}\u2069${m.slice(trimmed.length)}`;
  });
}

export type SnapshotSite = Snapshot["sites"][number];
export type SnapshotLine = Snapshot["lines"][number];

/** Everything the document needs, derived once from the snapshot and the language. */
export function docModel(s: Snapshot, lang: Lang) {
  const t = makeT(lang);
  const ar = lang === "ar";
  const families: Family[] = (["DIA", "SDW", "SIP"] as Family[]).filter((f) => s.sites.some((x) => (f === "DIA" ? x.dia : f === "SDW" ? x.sdwan : x.sip)));
  const join = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(t("common.listSeparator"))} ${t("common.and")}${ar ? "" : " "}${items[items.length - 1]}`);
  const money = (fils: number) => formatAmount(fils);
  const bhd = (fils: number) => (ar ? `${formatAmount(fils)} ${t("common.currency")}` : `${t("common.currency")} ${formatAmount(fils)}`);
  const itemName = (sku: string) => {
    const it = CATALOG.items[sku];
    return it ? (ar ? isolateLtr(it.nameAr || it.name) : it.name) : sku;
  };
  const itemShort = (sku: string) => {
    const it = CATALOG.items[sku];
    return it ? (ar ? isolateLtr(it.shortAr || it.short) : it.short) : sku;
  };
  const familyName = (f: Family) => (ar ? CATALOG.families[f].nameAr : CATALOG.families[f].name);
  const familyDesc = (f: Family) => (ar ? CATALOG.families[f].descriptionAr : CATALOG.families[f].description);
  const itemDesc = (sku: string) => {
    const it = CATALOG.items[sku];
    return it ? (ar ? it.descriptionAr : it.description) ?? "" : "";
  };
  const siteName = (id: string | null) => {
    if (!id) return t("commercial.allSites");
    const site = s.sites.find((x) => x.id === id);
    return site ? (ar && site.nameAr ? site.nameAr : site.name) : id;
  };
  const area = (a: string) => (ar ? areaAr(a) : a);
  const address = (site: SnapshotSite) => {
    const parts = [site.address.office, `${t("common.building")} ${site.address.building}`, `${t("common.road")} ${site.address.road}`, `${t("common.block")} ${site.address.block}`, area(site.address.area)].filter(Boolean);
    return parts.join(t("common.listSeparator"));
  };
  const customerName = ar && s.customer.legalNameAr ? s.customer.legalNameAr : s.customer.legalName;
  const customerShort = ar && s.customer.legalNameAr ? s.customer.legalNameAr : s.customer.shortName;
  const contactName = (c: Snapshot["contacts"]["decisionMaker"]) => (ar && c.nameAr ? c.nameAr : c.name);
  const contactTitle = (c: Snapshot["contacts"]["decisionMaker"]) => (ar && c.titleAr ? c.titleAr : c.title);
  const date = (iso: string) => longDate(iso, lang);
  const serviceTitles = families.map((f) => t(`cover.service.${f}`));
  const slaTier = s.sites.some((x) => x.dia?.sla === "Premium") ? t("sla.premium") : t("sla.standard");
  const bandwidthLabel = (sku: string) => {
    const mbps = PRICEBOOK.items[sku]?.bandwidthMbps ?? 0;
    return mbps >= 1000 ? `${mbps / 1000} Gbps` : `${mbps} Mbps`;
  };
  const clauses = CLAUSES[lang].clauses;
  const tt = (key: string, params?: Record<string, string | number>) => (ar ? isolateLtr(t(key, params)) : t(key, params));
  return { t: tt, ar, lang, s, families, join, money, bhd, itemName, itemShort, itemDesc, familyName, familyDesc, siteName, address, area, customerName, customerShort, contactName, contactTitle, date, serviceTitles, slaTier, bandwidthLabel, clauses, pct: formatBp };
}
export type DocModel = ReturnType<typeof docModel>;

/** Standard lead times in working days for the plan and the site schedule. */
export function siteLeadTime(site: SnapshotSite): { access: number; overlay: number; total: number; kind: "new" | "upgrade" | "continue" | "none" } {
  const lt = PRICEBOOK.leadTimesWorkingDays;
  let access = 0;
  let kind: "new" | "upgrade" | "continue" | "none" = "none";
  if (site.dia) {
    if (site.dia.lineType === "New") {
      access = site.coverage === "off-net" ? lt.offNetNew : lt.onNetNew;
      kind = "new";
    } else if (site.dia.lineType === "Upgrade") {
      access = lt.upgrade;
      kind = "upgrade";
    } else {
      kind = "continue";
    }
  }
  let overlay = 0;
  if (site.sdwan) overlay = Math.max(overlay, lt.sdwanAfterUnderlay);
  if (site.sip) overlay = Math.max(overlay, site.sip.portNumbers > 0 ? lt.porting : lt.sip);
  return { access, overlay, total: access + overlay, kind };
}
