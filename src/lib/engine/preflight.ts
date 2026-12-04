import { formatAmount } from "./money";
import { item, sipTierFils, termMultiplierBp, type PriceResult } from "./pricing";
import type { ApprovalRouting } from "./approvals";
import type { ReferenceData } from "./reference";
import type { ApprovalRecord, Check, DefectClass, Line, PreflightResult, ProposalInput, RuleOutcome, Totals } from "./types";

export const DEFECT_CLASSES: Record<DefectClass, string> = {
  D1: "Customer data",
  D2: "Price",
  D3: "Arithmetic and tax",
  D4: "Configuration",
  D5: "Authorization",
  D6: "Legal content",
  D7: "Brand and format",
  D8: "Completeness and validity",
};

export interface PreflightContext {
  ref: ReferenceData;
  input: ProposalInput;
  priced: PriceResult;
  rules: RuleOutcome[];
  routing: ApprovalRouting;
  /** Approval records of the version under review, or null while the draft has not been submitted. */
  approvals: ApprovalRecord[] | null;
  customer: { legalName: string; cr: string; vat: string; billingEntity: string; address: { building: string; road: string; block: string } };
  usedVersions: { template: string; clauseLibrary: string; priceBook: string; slaAnnex: string; brandTokens: string };
  validUntil: string;
  today: string;
  renderedSections: string[];
  brandTokensLoaded: boolean;
}

/* ---------------- D3: an independent arithmetic path in BigInt ---------------- */

const B = (n: number) => BigInt(n);
function bigRound(num: bigint, den: bigint): bigint {
  // half up, symmetric for negatives
  if (num < 0n) return -bigRound(-num, den);
  return (num * 2n + den) / (den * 2n);
}

/** Recomputes the totals from the price book and configuration using BigInt, without the pricing module. */
export function independentTotals(input: ProposalInput, lines: Line[], ref: ReferenceData): Record<keyof Omit<Totals, "currency" | "term">, bigint> {
  const pb = ref.pricebook;
  const mult = B(termMultiplierBp(pb, input.term));
  const TEN_K = 10000n;
  let recurring = 0n;
  let offnet = 0n;
  let edges = 0n;
  let nrc = 0n;
  let nrcGross = 0n;
  let sla = 0n;
  let listMrc = 0n;
  let coreList = 0n;
  let coreAdj = 0n;
  for (const l of lines) {
    const pi = pb.items[l.sku];
    const qty = B(l.qty);
    if (!l.recurring) {
      const full = B(pi?.nrcFils ?? 0) * qty;
      nrcGross += full;
      nrc += l.waived ? 0n : full;
      continue;
    }
    if (l.category === "core") {
      const list = l.sku === "KT-SIP-CH" ? B(sipTierFils(pb, l.qty)) : B(pi?.mrcFils ?? 0);
      const unit = bigRound(list * mult, TEN_K);
      recurring += unit * qty;
      coreList += list * qty;
      coreAdj += unit * qty;
      listMrc += list * qty;
      if (l.family === "SDW") edges += unit * qty;
    } else if (l.category === "sla") {
      const core = lines.find((c) => c.siteId === l.siteId && c.category === "core" && c.family === "DIA");
      const coreUnit = bigRound(B(pb.items[core!.sku].mrcFils ?? 0) * mult, TEN_K);
      const v = bigRound(coreUnit * B(pb.premiumSlaRateBp), TEN_K);
      sla += v;
      recurring += v;
    } else if (l.category === "bundle") {
      // handled after edges are known
    } else {
      const v = B(pi?.mrcFils ?? 0) * qty;
      recurring += v;
      listMrc += v;
      if (l.category === "offnet") offnet += v;
    }
  }
  const hasBundle = lines.some((l) => l.category === "bundle");
  const bundle = hasBundle ? -bigRound(edges * B(pb.bundleRateBp), TEN_K) : 0n;
  recurring += bundle;
  const discountBase = recurring - offnet;
  const discount = bigRound(discountBase * B(input.discountBp), TEN_K);
  const netMrc = recurring - discount;
  const vatBp = B(pb.vatRateBp);
  const mrcVat = bigRound(netMrc * vatBp, TEN_K);
  const nrcVat = bigRound(nrc * vatBp, TEN_K);
  const term = B(input.term);
  const tcvExVat = netMrc * term + nrc;
  const tcvVat = mrcVat * term + nrcVat;
  return {
    listMrc,
    termAdjustment: coreAdj - coreList,
    slaTotal: sla,
    bundle,
    mrcSubtotal: recurring,
    offnetMrc: offnet,
    discountBase,
    discountBp: B(input.discountBp),
    discount,
    netMrc,
    mrcVat,
    mrcInclVat: netMrc + mrcVat,
    nrcGross,
    nrcWaived: nrcGross - nrc,
    nrcTotal: nrc,
    nrcVat,
    nrcInclVat: nrc + nrcVat,
    tcvExVat,
    tcvVat,
    tcvInclVat: tcvExVat + tcvVat,
  };
}

/** Expected unit price for a line, looked up from the active price book (D2). */
export function expectedUnit(line: Line, lines: Line[], input: ProposalInput, ref: ReferenceData): number | null {
  const pb = ref.pricebook;
  const pi = pb.items[line.sku];
  if (!pi) return null;
  const mult = termMultiplierBp(pb, input.term);
  const adj = (list: number) => Math.floor((2 * list * mult + 10000) / 20000);
  if (!line.recurring) return pi.nrcFils ?? null;
  if (line.category === "core") return adj(line.sku === "KT-SIP-CH" ? sipTierFils(pb, line.qty) : (pi.mrcFils ?? 0));
  if (line.category === "sla") {
    const core = lines.find((c) => c.siteId === line.siteId && c.category === "core" && c.family === "DIA");
    if (!core) return null;
    const coreUnit = adj(item(pb, core.sku).mrcFils ?? 0);
    return Math.floor((2 * coreUnit * pb.premiumSlaRateBp + 10000) / 20000);
  }
  if (line.category === "bundle") return line.unitFils; // derived line, verified by D3
  return pi.mrcFils ?? null;
}

/* ------------------------------- Preflight ------------------------------- */

export function runPreflight(ctx: PreflightContext): PreflightResult {
  const checks: Check[] = [];
  const add = (c: Omit<Check, "resolvedByApproval" | "ruleId" | "siteId"> & Partial<Pick<Check, "resolvedByApproval" | "ruleId" | "siteId">>) =>
    checks.push({ resolvedByApproval: false, ruleId: null, siteId: null, ...c });
  const fromRule = (id: string, title: string) => {
    const r = ctx.rules.find((x) => x.ruleId === id);
    if (!r) return;
    const first = r.findings[0];
    add({
      id: `rule-${id}`,
      defectClass: r.defectClass,
      title: `${id} ${title}`,
      status: r.status,
      message: r.status === "pass" ? (r.applicable ? "Passed." : "Not applicable to this configuration.") : r.findings.map((f) => f.message).join(" "),
      step: r.step,
      field: first?.field ?? "",
      siteId: first?.siteId ?? null,
      resolvedByApproval: r.resolvedByApproval,
      ruleId: id,
    });
  };
  const { pricebook: pb, templates } = ctx.ref;

  // D1 Customer data
  fromRule("R16", "Customer data matches CRM");
  add({ id: "d1-cr", defectClass: "D1", title: "CR number format", status: /^\d{4,6}-\d{1,2}$/.test(ctx.customer.cr) ? "pass" : "block", message: /^\d{4,6}-\d{1,2}$/.test(ctx.customer.cr) ? `CR ${ctx.customer.cr} is valid.` : `CR "${ctx.customer.cr}" is not in the format registration-branch.`, step: 1, field: "account" });
  const vatOk = /^\d{15}$/.test(ctx.customer.vat);
  add({ id: "d1-vat", defectClass: "D1", title: "VAT account number", status: vatOk ? "pass" : "block", message: vatOk ? "VAT account number has 15 digits." : "VAT account number must be 15 digits. Correct it in the CRM.", step: 1, field: "account" });
  const billOk = ctx.customer.billingEntity.trim().length > 0;
  add({ id: "d1-billing", defectClass: "D1", title: "Billing entity present", status: billOk ? "pass" : "block", message: billOk ? "Billing entity is set from the CRM." : "Billing entity is missing in the CRM.", step: 1, field: "account" });

  // D2 Price
  const mismatches = ctx.priced.lines.filter((l) => {
    const exp = expectedUnit(l, ctx.priced.lines, ctx.input, ctx.ref);
    return exp === null || exp !== (l.recurring ? l.unitFils : l.listUnitFils);
  });
  add({ id: "d2-unit", defectClass: "D2", title: "Unit prices match the price book", status: mismatches.length ? "block" : "pass", message: mismatches.length ? `Unit price differs for ${mismatches.map((m) => m.sku).join(", ")}.` : `All ${ctx.priced.lines.length} lines match ${pb.version}.`, step: 4, field: "lines" });
  const pbOk = ctx.usedVersions.priceBook === pb.version;
  add({ id: "d2-version", defectClass: "D2", title: "Price book version is current", status: pbOk ? "pass" : "block", message: pbOk ? `${pb.version} effective ${pb.effectiveFrom}.` : `Proposal uses ${ctx.usedVersions.priceBook}, current is ${pb.version}.`, step: 4, field: "pricebook" });

  // D3 Arithmetic and tax
  const indep = independentTotals(ctx.input, ctx.priced.lines, ctx.ref);
  const diffs = (Object.keys(indep) as (keyof typeof indep)[]).filter((k) => B(ctx.priced.totals[k] as number) !== indep[k]);
  add({ id: "d3-recompute", defectClass: "D3", title: "Totals recomputed independently", status: diffs.length ? "block" : "pass", message: diffs.length ? `Mismatch in ${diffs.join(", ")}.` : `Independent recomputation agrees. TCV excl. VAT BHD ${formatAmount(ctx.priced.totals.tcvExVat)}.`, step: 4, field: "totals" });
  const fmt = /^-?\d{1,3}(,\d{3})*\.\d{3}$/.test(formatAmount(ctx.priced.totals.tcvInclVat));
  const curOk = pb.currency === "BHD" && pb.decimals === 3 && fmt;
  add({ id: "d3-currency", defectClass: "D3", title: "Currency BHD with 3 decimals", status: curOk ? "pass" : "block", message: curOk ? "Amounts in BHD with 3 decimal places." : "Currency or decimals are wrong.", step: 4, field: "totals" });
  const vatOkRate = pb.vatRateBp === 1000;
  add({ id: "d3-vat", defectClass: "D3", title: "VAT rate 10%", status: vatOkRate ? "pass" : "block", message: vatOkRate ? "VAT at 10% on recurring and one-time charges." : "VAT rate is not 10%.", step: 4, field: "totals" });

  // D4 Configuration
  const d4: [string, string][] = [
    ["R01", "DDoS needs 100 Mbps or more"],
    ["R02", "No managed router on SD-WAN sites"],
    ["R03", "Termination device present"],
    ["R04", "SD-WAN topology"],
    ["R05", "Edge size covers underlay"],
    ["R06", "SD-WAN underlay present"],
    ["R08", "SIP access circuit"],
    ["R09", "SIP-enabled PBX"],
    ["R10", "SIP channels and numbers"],
    ["R11", "IPv4 block limit"],
    ["R12", "Minimum term"],
    ["R14", "Off-net feasibility"],
    ["R15", "Premium SLA off-net approval"],
    ["R20", "Renewals due within 90 days"],
  ];
  for (const [id, title] of d4) fromRule(id, title);
  if (ctx.priced.lines.length === 0) add({ id: "d4-empty", defectClass: "D4", title: "At least one service configured", status: "block", message: "Configure at least one service.", step: 3, field: "services" });

  // D5 Authorization
  fromRule("R13", "Discount within the standard matrix");
  if (!ctx.routing.nonStandard) {
    const req = ctx.routing.required;
    if (req.length === 0) {
      add({ id: "d5-approvals", defectClass: "D5", title: "Approvals required by the matrix", status: "pass", message: "No approval required.", step: 6, field: "approvals" });
    } else {
      const recs = ctx.approvals ?? [];
      const missing = req.filter((r) => {
        const rec = recs.find((x) => x.role === r.role && x.triggerKey === r.triggerKey);
        return !rec || (rec.status !== "Approved" && rec.status !== "CarriedForward");
      });
      add({
        id: "d5-approvals",
        defectClass: "D5",
        title: "Approvals required by the matrix",
        status: missing.length ? "block" : "pass",
        message: missing.length ? `Awaiting approval: ${missing.map((m) => m.role.replace(/-/g, " ")).join(", ")}.` : `All ${req.length} approvals granted or carried forward for this version.`,
        step: 6,
        field: "approvals",
        resolvedByApproval: true,
      });
    }
  }

  // D6 Legal content
  const clOk = ctx.usedVersions.clauseLibrary === ctx.ref.clauseLibraryVersion;
  add({ id: "d6-clauses", defectClass: "D6", title: "Clause library version is current", status: clOk ? "pass" : "block", message: clOk ? `${ctx.ref.clauseLibraryVersion} approved by Legal.` : `Proposal uses ${ctx.usedVersions.clauseLibrary}.`, step: 5, field: "clauses" });
  const tiers = new Set(ctx.input.sites.filter((s) => s.dia).map((s) => s.dia!.sla));
  const annexOk = ctx.usedVersions.slaAnnex === ctx.ref.slaAnnexVersion;
  add({ id: "d6-sla", defectClass: "D6", title: "SLA annex matches selected tiers", status: annexOk ? "pass" : "block", message: annexOk ? (tiers.size ? `${ctx.ref.slaAnnexVersion} covers ${[...tiers].join(" and ")}.` : `${ctx.ref.slaAnnexVersion} attached.`) : "SLA annex version is outdated.", step: 5, field: "sla" });
  fromRule("R18", "No unapproved commitment language");
  fromRule("R07", "Customer-provided underlay SLA text");

  // D7 Brand and format
  const tpl = templates.versions.find((v) => v.version === ctx.usedVersions.template);
  const tplOk = ctx.usedVersions.template === templates.current && !!tpl?.locked;
  add({ id: "d7-template", defectClass: "D7", title: "Current locked template", status: tplOk ? "pass" : "block", message: tplOk ? `${templates.current}, locked by Marketing and Brand.` : `Template ${ctx.usedVersions.template} is not the current locked version.`, step: 5, field: "template" });
  const tokOk = ctx.brandTokensLoaded && ctx.usedVersions.brandTokens === ctx.ref.brandTokensVersion;
  add({ id: "d7-brand", defectClass: "D7", title: "Brand tokens and fonts loaded", status: tokOk ? "pass" : "block", message: tokOk ? `Brand tokens ${ctx.ref.brandTokensVersion} with IBM Plex fonts.` : "Brand tokens are not loaded.", step: 5, field: "template" });
  add({ id: "d7-footer", defectClass: "D7", title: "Footer present", status: templates.footer.present ? "pass" : "block", message: templates.footer.present ? "Footer carries reference, version, page numbers, template and clause library." : "Footer is missing from the template.", step: 5, field: "template" });

  // D8 Completeness and validity
  const missingSections = templates.mandatorySections.filter((s) => !ctx.renderedSections.includes(s));
  add({ id: "d8-sections", defectClass: "D8", title: "Mandatory sections present", status: missingSections.length ? "block" : "pass", message: missingSections.length ? `Missing: ${missingSections.join(", ")}.` : `All ${templates.mandatorySections.length} mandatory sections present.`, step: 5, field: "sections" });
  fromRule("R17", "Decision maker and billing contact");
  const validOk = ctx.validUntil > ctx.today;
  add({ id: "d8-validity", defectClass: "D8", title: "Validity date in the future", status: validOk ? "pass" : "block", message: validOk ? `Valid until ${ctx.validUntil}.` : `Validity date ${ctx.validUntil} has passed.`, step: 4, field: "validity" });
  const sigOk = ctx.renderedSections.includes("acceptance");
  add({ id: "d8-signature", defectClass: "D8", title: "Signature block present", status: sigOk ? "pass" : "block", message: sigOk ? "Acceptance section with signature blocks for both parties." : "Signature block missing.", step: 5, field: "sections" });
  fromRule("R19", "Customer note within 600 characters");

  const order: DefectClass[] = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8"];
  checks.sort((a, b) => order.indexOf(a.defectClass) - order.indexOf(b.defectClass));
  const blocking = checks.filter((c) => c.status === "block");
  const approvalBlocks = blocking.filter((c) => c.resolvedByApproval).length;
  const hardBlocks = blocking.length - approvalBlocks;
  return {
    checks,
    total: checks.length,
    passing: checks.length - blocking.length,
    blocking: blocking.length,
    warnings: checks.filter((c) => c.status === "warn").length,
    approvalBlocks,
    canSubmit: hardBlocks === 0 && !ctx.routing.nonStandard && ctx.routing.required.length > 0,
    canGenerate: blocking.length === 0 && !ctx.routing.nonStandard,
  };
}
