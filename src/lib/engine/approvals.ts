import { formatAmount, formatBp1 } from "./money";
import { marginBelow, type PriceResult } from "./pricing";
import type { ApprovalMatrix } from "./reference";
import type { ApprovalReason, ApprovalRecord, ApproverRole, ProposalInput, RequiredApproval } from "./types";

export const APPROVER_LABEL: Record<ApproverRole, string> = {
  "service-delivery": "Service Delivery",
  "head-enterprise-sales": "Head of Enterprise Sales",
  cco: "Chief Commercial Officer",
  "commercial-finance": "Commercial Finance",
};

export interface ApprovalRouting {
  nonStandard: boolean;
  nonStandardReason: string | null;
  required: RequiredApproval[];
}

/**
 * Returns the approvals the matrix requires, in routing order, with the reason
 * for each and a trigger key. The trigger key holds exactly the inputs that
 * caused the approval, so an unchanged key on a later version can carry forward.
 */
export function routeApprovals(input: ProposalInput, priced: PriceResult, matrix: ApprovalMatrix): ApprovalRouting {
  const { totals, internal } = priced;
  const reasons = new Map<ApproverRole, { reasons: ApprovalReason[]; keys: string[] }>();
  const add = (role: ApproverRole, reason: ApprovalReason, key: string) => {
    const entry = reasons.get(role) ?? { reasons: [], keys: [] };
    entry.reasons.push(reason);
    entry.keys.push(key);
    reasons.set(role, entry);
  };

  const d = input.discountBp;
  if (d > matrix.nonStandardAboveBp) {
    return {
      nonStandard: true,
      nonStandardReason: `Discount ${formatBp1(d)} is above ${formatBp1(matrix.nonStandardAboveBp)}. Non-standard deal. Route to Bid Desk.`,
      required: [],
    };
  }

  const bands = [...matrix.discountBands].sort((a, b) => a.maxBp - b.maxBp);
  const band = bands.find((b) => d <= b.maxBp);
  if (band && band.roles.length > 0) {
    const prev = bands[bands.indexOf(band) - 1];
    const floor = prev ? prev.maxBp : 0;
    for (const role of band.roles) {
      add(role, { code: "discount", text: `Discount ${formatBp1(d)} is above ${formatBp1(floor)} (${band.label}).` }, `discount=${d}`);
    }
  }

  if (totals.tcvExVat > matrix.tcvThresholdFils) {
    add("commercial-finance", { code: "tcv", text: `TCV excl. VAT BHD ${formatAmount(totals.tcvExVat)} is above BHD ${formatAmount(matrix.tcvThresholdFils)}.` }, `tcv=${totals.tcvExVat}`);
  }

  if (marginBelow(totals, internal, matrix.minMarginBp)) {
    add("commercial-finance", { code: "margin", text: `Gross margin ${formatBp1(internal.marginBp)} is below ${formatBp1(matrix.minMarginBp)}.` }, `margin=${internal.marginBp}`);
  }

  const hasNewDia = input.sites.some((s) => s.dia?.lineType === "New");
  if (input.term === 24 && input.waiverRequested && hasNewDia) {
    add(matrix.waiver24Role, { code: "waiver24", text: "Installation waiver requested on a 24 month term." }, `waiver24=${input.sites.filter((s) => s.dia?.lineType === "New").map((s) => s.id).sort().join("+")}`);
  }

  const offnet = input.sites.filter((s) => s.coverage === "off-net" && s.dia);
  if (offnet.length > 0) {
    const names = offnet.map((s) => `${s.name} (Block ${s.address.block})`).join(", ");
    add(matrix.offnetRole, { code: "offnet", text: `Off-net site: ${names}. Confirm feasibility and lead time.` }, `offnet=${offnet.map((s) => `${s.id}@${s.address.block}`).sort().join("+")}`);
  }
  const premiumOffnet = offnet.filter((s) => s.dia?.sla === "Premium");
  if (premiumOffnet.length > 0) {
    add(matrix.premiumOffnetRole, { code: "premiumOffnet", text: `Premium SLA on off-net site: ${premiumOffnet.map((s) => s.name).join(", ")}.` }, `premiumOffnet=${premiumOffnet.map((s) => s.id).sort().join("+")}`);
  }

  const required: RequiredApproval[] = matrix.order
    .filter((role) => reasons.has(role))
    .map((role) => {
      const r = reasons.get(role)!;
      return { role, reasons: r.reasons, triggerKey: `${role}|${[...r.keys].sort().join("|")}` };
    });
  return { nonStandard: false, nonStandardReason: null, required };
}

/**
 * Builds the approval records for a newly sealed version. Approvals that were
 * approved (or carried forward) on the previous version with an identical
 * trigger key carry forward. Everything else is requested again.
 */
export function buildApprovalRecords(required: RequiredApproval[], previous: ApprovalRecord[] | null, previousVersion: string | null, now: string): ApprovalRecord[] {
  return required.map((r) => {
    const prior = previous?.find((p) => p.role === r.role);
    if (prior && prior.triggerKey === r.triggerKey && (prior.status === "Approved" || prior.status === "CarriedForward")) {
      return {
        ...r,
        status: "CarriedForward",
        requestedAt: now,
        actedAt: now,
        comment: "Carried forward, inputs unchanged",
        carriedFromVersion: prior.carriedFromVersion ?? previousVersion,
      };
    }
    return { ...r, status: "Pending", requestedAt: now, actedAt: null, comment: null, carriedFromVersion: null };
  });
}

/** The approval that is currently actionable: the first one in routing order that is still pending. */
export function currentApproval(records: ApprovalRecord[]): ApprovalRecord | null {
  for (const r of records) {
    if (r.status === "Approved" || r.status === "CarriedForward") continue;
    if (r.status === "Pending") return r;
    return null; // a change request or rejection stops the chain
  }
  return null;
}

export function allApproved(records: ApprovalRecord[]): boolean {
  return records.every((r) => r.status === "Approved" || r.status === "CarriedForward");
}

export function approvedRoles(records: ApprovalRecord[]): ApproverRole[] {
  return records.filter((r) => r.status === "Approved" || r.status === "CarriedForward").map((r) => r.role);
}
