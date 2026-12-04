import type { ApproverRole, Family } from "./types";

export interface PriceItem {
  family: Family;
  kind: "core" | "sla" | "option" | "nrc" | "offnet" | "bundle";
  mrcFils?: number;
  nrcFils?: number;
  rateBp?: number;
  costRatioBp?: number;
  bandwidthMbps?: number;
  maxUnderlayMbps?: number;
  minBandwidthMbps?: number;
  maxPerSite?: number;
  numbers?: number;
  multipleOf?: number;
  waivable?: boolean;
  tiers?: { minQty: number; maxQty: number | null; mrcFils: number }[];
}

export interface Pricebook {
  version: string;
  effectiveFrom: string;
  owner: string;
  currency: "BHD";
  decimals: number;
  vatRateBp: number;
  termMultipliersBp: Record<"12" | "24" | "36", number>;
  minimumTermMonths: Record<Family, number>;
  premiumSlaRateBp: number;
  bundleRateBp: number;
  bundleMinSites: number;
  maxIpBlocksPerSite: number;
  history: { version: string; effectiveFrom: string; note: string }[];
  items: Record<string, PriceItem>;
  sipUsageRateCard: { key: string; rateFils: number | null; from?: boolean }[];
  leadTimesWorkingDays: {
    onNetNew: number;
    offNetNew: number;
    upgrade: number;
    continue: number;
    sdwanAfterUnderlay: number;
    sip: number;
    porting: number;
  };
}

export interface DiscountBand {
  id: string;
  maxBp: number;
  roles: ApproverRole[];
  label: string;
}

export interface ApprovalMatrix {
  version: string;
  owner: string;
  effectiveFrom: string;
  discountBands: DiscountBand[];
  nonStandardAboveBp: number;
  tcvThresholdFils: number;
  minMarginBp: number;
  waiver24Role: ApproverRole;
  offnetRole: ApproverRole;
  premiumOffnetRole: ApproverRole;
  order: ApproverRole[];
  targetTurnaroundHours: number;
}

export interface RuleDef {
  id: string;
  severity: "Block" | "Warn";
  defectClass: "D1" | "D2" | "D3" | "D4" | "D5" | "D6" | "D7" | "D8";
  owner: string;
  check: string;
  params: Record<string, unknown>;
  step: number;
  field: string;
  message: string;
  warnMessage?: string;
  resolvedByApproval?: boolean;
}

export interface RuleSet {
  version: string;
  rules: RuleDef[];
}

export interface TemplateConfig {
  current: string;
  owner: string;
  versions: { version: string; status: string; locked: boolean; approvedOn: string; approvedBy: string; brandTokens: string; notes: string }[];
  sections: string[];
  mandatorySections: string[];
  footer: { present: boolean; fields: string[] };
  variants: {
    letter: Record<"new" | "expansion" | "renewal", string[]>;
    summary: Record<"new" | "expansion" | "renewal", string[]>;
  };
}

export interface ClauseLibrary {
  library: string;
  owner: string;
  approvedOn: string;
  slaAnnex: string;
  clauses: { id: string; title: string; text: string }[];
}

export interface CoverageData {
  version: string;
  owner: string;
  updatedOn: string;
  areas: { en: string; ar: string; blocks: number[] }[];
  onNetBlocks: number[];
  offNetNote: string;
}

/** Everything the engine needs that comes from governed reference data. */
export interface ReferenceData {
  pricebook: Pricebook;
  rules: RuleSet;
  templates: TemplateConfig;
  clauseLibraryVersion: string;
  slaAnnexVersion: string;
  catalogVersion: string;
  brandTokensVersion: string;
}
