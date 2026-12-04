import pricebookJson from "../../data/pricebook.json";
import rulesJson from "../../data/rules.json";
import matrixJson from "../../data/approval-matrix.json";
import templatesJson from "../../data/templates.json";
import clausesEn from "../../data/clauses.en.json";
import clausesAr from "../../data/clauses.ar.json";
import coverageJson from "../../data/coverage.json";
import catalogJson from "../../data/catalog.json";
import type { ApprovalMatrix, ClauseLibrary, CoverageData, Pricebook, ReferenceData, RuleSet, TemplateConfig } from "./engine/reference";

export const PRICEBOOK = pricebookJson as unknown as Pricebook;
export const RULES = rulesJson as unknown as RuleSet;
export const DEFAULT_MATRIX = matrixJson as unknown as ApprovalMatrix;
export const TEMPLATES = templatesJson as unknown as TemplateConfig;
export const CLAUSES: Record<"en" | "ar", ClauseLibrary> = { en: clausesEn as ClauseLibrary, ar: clausesAr as ClauseLibrary };
export const COVERAGE = coverageJson as unknown as CoverageData;

export interface CatalogEntry {
  name: string;
  nameAr: string;
  short: string;
  shortAr: string;
  description?: string;
  descriptionAr?: string;
}
export interface Catalog {
  version: string;
  owner: string;
  approvedOn: string;
  families: Record<"DIA" | "SDW" | "SIP", { name: string; nameAr: string; description: string; descriptionAr: string }>;
  items: Record<string, CatalogEntry>;
}
export const CATALOG = catalogJson as unknown as Catalog;

export const BRAND_TOKENS_VERSION = "BT-1.0";

export const REFERENCE: ReferenceData = {
  pricebook: PRICEBOOK,
  rules: RULES,
  templates: TEMPLATES,
  clauseLibraryVersion: CLAUSES.en.library,
  slaAnnexVersion: CLAUSES.en.slaAnnex,
  catalogVersion: CATALOG.version,
  brandTokensVersion: BRAND_TOKENS_VERSION,
};

export function currentVersions() {
  return {
    template: TEMPLATES.current,
    clauseLibrary: CLAUSES.en.library,
    slaAnnex: CLAUSES.en.slaAnnex,
    priceBook: PRICEBOOK.version,
    catalog: CATALOG.version,
    brandTokens: BRAND_TOKENS_VERSION,
  };
}

export function areaAr(area: string): string {
  return COVERAGE.areas.find((a) => a.en === area)?.ar ?? area;
}

export function coverageForBlock(block: string | number): { coverage: "on-net" | "off-net" | "unknown"; leadTimeDays: number | null; area: string | null } {
  const n = Number(block);
  if (!Number.isInteger(n) || n <= 0) return { coverage: "unknown", leadTimeDays: null, area: null };
  const area = COVERAGE.areas.find((a) => a.blocks.includes(n))?.en ?? null;
  const onNet = COVERAGE.onNetBlocks.includes(n);
  return {
    coverage: onNet ? "on-net" : "off-net",
    leadTimeDays: onNet ? PRICEBOOK.leadTimesWorkingDays.onNetNew : PRICEBOOK.leadTimesWorkingDays.offNetNew,
    area,
  };
}
