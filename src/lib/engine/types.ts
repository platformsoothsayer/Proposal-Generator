import { z } from "zod";

export const TERMS = [12, 24, 36] as const;
export type Term = (typeof TERMS)[number];
export type Lang = "en" | "ar";
export type Family = "DIA" | "SDW" | "SIP";
export type EdgeSize = "S" | "M" | "L";
export type SlaTier = "Standard" | "Premium";
export type LineType = "New" | "Upgrade" | "Continue" | "Waived" | "Bundle" | "Discount";
export type Coverage = "on-net" | "off-net" | "unknown";
export type OpportunityType = "new" | "expansion" | "renewal";
export type DefectClass = "D1" | "D2" | "D3" | "D4" | "D5" | "D6" | "D7" | "D8";

export const DIA_SKUS = ["KT-DIA-020", "KT-DIA-050", "KT-DIA-100", "KT-DIA-200", "KT-DIA-500", "KT-DIA-1G"] as const;
export type DiaSku = (typeof DIA_SKUS)[number];

export const ROLES = [
  "account-manager",
  "head-enterprise-sales",
  "cco",
  "commercial-finance",
  "service-delivery",
  "legal",
  "sales-operations",
] as const;
export type Role = (typeof ROLES)[number];
export type ApproverRole = "service-delivery" | "head-enterprise-sales" | "cco" | "commercial-finance";

/* ----------------------------- Configuration ----------------------------- */

export const addressSchema = z.object({
  office: z.string().default(""),
  building: z.string(),
  road: z.string(),
  block: z.string(),
  area: z.string(),
});
export type Address = z.infer<typeof addressSchema>;

export const diaConfigSchema = z.object({
  sku: z.enum(DIA_SKUS),
  lineType: z.enum(["New", "Upgrade", "Continue"]),
  replacesServiceId: z.string().nullable().default(null),
  sla: z.enum(["Standard", "Premium"]),
  managedRouter: z.boolean(),
  routerLineType: z.enum(["New", "Continue"]).default("New"),
  customerCpe: z.boolean(),
  ipBlocks: z.number().int().min(0),
  ddos: z.boolean(),
  backup: z.boolean(),
});
export type DiaConfig = z.infer<typeof diaConfigSchema>;

export const sdwanConfigSchema = z.object({
  edge: z.enum(["S", "M", "L"]),
  security: z.boolean(),
  byoUnderlay: z.boolean(),
  byoBandwidthMbps: z.number().int().min(0).default(0),
});
export type SdwanConfig = z.infer<typeof sdwanConfigSchema>;

export const sipConfigSchema = z.object({
  channels: z.number().int().min(0),
  did10: z.number().int().min(0),
  did100: z.number().int().min(0),
  portNumbers: z.number().int().min(0),
});
export type SipConfig = z.infer<typeof sipConfigSchema>;

export const siteSchema = z.object({
  id: z.string(),
  name: z.string(),
  nameAr: z.string().default(""),
  locationId: z.string().nullable().default(null),
  address: addressSchema,
  coverage: z.enum(["on-net", "off-net", "unknown"]),
  isHub: z.boolean(),
  installedServiceIds: z.array(z.string()).default([]),
  dia: diaConfigSchema.nullable(),
  sdwan: sdwanConfigSchema.nullable(),
  sip: sipConfigSchema.nullable(),
});
export type Site = z.infer<typeof siteSchema>;

export const contentSchema = z.object({
  letterVariant: z.string(),
  summaryVariant: z.string(),
  note: z.string(),
  languages: z.array(z.enum(["en", "ar"])).min(1),
  includeRateCard: z.boolean(),
});
export type ContentConfig = z.infer<typeof contentSchema>;

export const proposalInputSchema = z.object({
  accountId: z.string(),
  opportunityId: z.string(),
  decisionMakerId: z.string().nullable(),
  billingContactId: z.string().nullable(),
  term: z.union([z.literal(12), z.literal(24), z.literal(36)]),
  discountBp: z.number().int().min(0),
  waiverRequested: z.boolean(),
  pbxSipDeclared: z.boolean(),
  sites: z.array(siteSchema),
  content: contentSchema,
});
export type ProposalInput = z.infer<typeof proposalInputSchema>;

/* --------------------------------- CRM ---------------------------------- */

export interface Location {
  id: string;
  name: string;
  nameAr: string;
  office: string;
  building: string;
  road: string;
  block: string;
  area: string;
}

export interface Account {
  id: string;
  legalName: string;
  legalNameAr: string;
  shortName: string;
  status: string;
  customerSinceYear: number | null;
  segment: string;
  vertical: string;
  sizeBand: string;
  cr: string;
  vat: string;
  address: Address & { city: string };
  billingEntity: string;
  preferredLanguage: Lang;
  pbxSipEnabled: boolean | null;
  existingKalaamNumbers: number;
  numbersAtOtherOperator: number;
  complete: boolean;
  locations: Location[];
}

export interface Contact {
  id: string;
  accountId: string;
  name: string;
  nameAr: string;
  title: string;
  titleAr: string;
  email: string;
  phone: string;
  role: string;
}

export interface Opportunity {
  id: string;
  accountId: string;
  name: string;
  nameAr: string;
  stage: string;
  type: OpportunityType;
  expectedCloseInDays: number;
  proposalStageSinceDays: number | null;
  owner: string;
  scenario: "A" | "B" | "C" | null;
}

export interface InstalledService {
  id: string;
  accountId: string;
  locationId: string | null;
  sku: DiaSku;
  sla: SlaTier;
  managedRouter: boolean;
  customerCpe: boolean;
  startedMonthsAgo: number;
  endsInDays: number;
  /** ISO date, materialized relative to the current date when the CRM is read. */
  endDate: string;
  status: string;
}

/* ------------------------------- Pricing -------------------------------- */

export interface Line {
  key: string;
  sku: string;
  family: Family;
  category: "core" | "sla" | "option" | "offnet" | "bundle" | "nrc";
  siteId: string | null;
  qty: number;
  listUnitFils: number;
  unitFils: number;
  amountFils: number;
  recurring: boolean;
  type: LineType;
  waived: boolean;
  originalAmountFils: number;
  waiverReason: "auto36" | "approved24" | null;
  costFils: number;
}

export interface Totals {
  currency: "BHD";
  term: Term;
  listMrc: number;
  termAdjustment: number;
  slaTotal: number;
  bundle: number;
  mrcSubtotal: number;
  offnetMrc: number;
  discountBase: number;
  discountBp: number;
  discount: number;
  netMrc: number;
  mrcVat: number;
  mrcInclVat: number;
  nrcGross: number;
  nrcWaived: number;
  nrcTotal: number;
  nrcVat: number;
  nrcInclVat: number;
  tcvExVat: number;
  tcvVat: number;
  tcvInclVat: number;
}

export interface Internal {
  monthlyCostFils: number;
  /** Gross margin in basis points, rounded half up. */
  marginBp: number;
}

/* ------------------------------ Approvals ------------------------------- */

export interface ApprovalReason {
  code: "discount" | "tcv" | "margin" | "waiver24" | "offnet" | "premiumOffnet";
  text: string;
}

export interface RequiredApproval {
  role: ApproverRole;
  reasons: ApprovalReason[];
  triggerKey: string;
}

export type ApprovalStatus = "Pending" | "Approved" | "ChangesRequested" | "Rejected" | "CarriedForward";

export interface ApprovalRecord extends RequiredApproval {
  status: ApprovalStatus;
  requestedAt: string;
  actedAt: string | null;
  comment: string | null;
  carriedFromVersion: string | null;
}

/* --------------------------- Rules and checks --------------------------- */

export type Outcome = "pass" | "warn" | "block";

export interface RuleFinding {
  message: string;
  siteId: string | null;
  field: string;
}

export interface RuleOutcome {
  ruleId: string;
  severity: "Block" | "Warn";
  defectClass: DefectClass;
  owner: string;
  status: Outcome;
  applicable: boolean;
  findings: RuleFinding[];
  step: number;
  resolvedByApproval: boolean;
}

export interface Check {
  id: string;
  defectClass: DefectClass;
  title: string;
  status: Outcome;
  message: string;
  step: number;
  field: string;
  siteId: string | null;
  resolvedByApproval: boolean;
  ruleId: string | null;
}

export interface PreflightResult {
  checks: Check[];
  passing: number;
  total: number;
  blocking: number;
  warnings: number;
  /** Blocks that only an approval can clear. These do not prevent submission. */
  approvalBlocks: number;
  canSubmit: boolean;
  canGenerate: boolean;
}

/* ------------------------------- Snapshot ------------------------------- */

export const snapshotSchema = z.object({
  ref: z.string(),
  version: z.string(),
  issueDate: z.string(),
  validUntil: z.string(),
  opportunity: z.object({ id: z.string(), name: z.string(), nameAr: z.string(), type: z.enum(["new", "expansion", "renewal"]) }),
  customer: z.object({
    id: z.string(),
    legalName: z.string(),
    legalNameAr: z.string(),
    shortName: z.string(),
    cr: z.string(),
    vat: z.string(),
    address: z.object({ office: z.string(), building: z.string(), road: z.string(), block: z.string(), area: z.string(), city: z.string() }),
    billingEntity: z.string(),
    segment: z.string(),
    vertical: z.string(),
    customerSinceYear: z.number().nullable(),
  }),
  contacts: z.object({
    decisionMaker: z.object({ name: z.string(), nameAr: z.string(), title: z.string(), titleAr: z.string(), email: z.string(), phone: z.string() }),
    billing: z.object({ name: z.string(), nameAr: z.string(), title: z.string(), titleAr: z.string(), email: z.string(), phone: z.string() }),
  }),
  term: z.number(),
  discountBp: z.number(),
  sites: z.array(siteSchema),
  installedBase: z.array(z.object({ id: z.string(), sku: z.string(), locationId: z.string().nullable(), sla: z.string(), endDate: z.string() })),
  lines: z.array(
    z.object({
      key: z.string(),
      sku: z.string(),
      family: z.enum(["DIA", "SDW", "SIP"]),
      category: z.enum(["core", "sla", "option", "offnet", "bundle", "nrc"]),
      siteId: z.string().nullable(),
      qty: z.number(),
      listUnitFils: z.number(),
      unitFils: z.number(),
      amountFils: z.number(),
      recurring: z.boolean(),
      type: z.enum(["New", "Upgrade", "Continue", "Waived", "Bundle", "Discount"]),
      waived: z.boolean(),
      originalAmountFils: z.number(),
      waiverReason: z.enum(["auto36", "approved24"]).nullable(),
    }),
  ),
  totals: z.object({
    currency: z.literal("BHD"),
    term: z.number(),
    listMrc: z.number(),
    termAdjustment: z.number(),
    slaTotal: z.number(),
    bundle: z.number(),
    mrcSubtotal: z.number(),
    offnetMrc: z.number(),
    discountBase: z.number(),
    discountBp: z.number(),
    discount: z.number(),
    netMrc: z.number(),
    mrcVat: z.number(),
    mrcInclVat: z.number(),
    nrcGross: z.number(),
    nrcWaived: z.number(),
    nrcTotal: z.number(),
    nrcVat: z.number(),
    nrcInclVat: z.number(),
    tcvExVat: z.number(),
    tcvVat: z.number(),
    tcvInclVat: z.number(),
  }),
  content: contentSchema,
  byoNoSla: z.boolean(),
  versions: z.object({ template: z.string(), clauseLibrary: z.string(), slaAnnex: z.string(), priceBook: z.string(), catalog: z.string(), brandTokens: z.string() }),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
