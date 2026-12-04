import { buildSnapshot } from "./engine/snapshot";
import { contactsOf, opportunity as getOpportunity } from "./crm/data";
import { nextVersion } from "./engine/versioning";
import type { Snapshot } from "./engine/types";
import { DEFAULT_MATRIX, REFERENCE, currentVersions } from "./data";
import { account as getAccount, crmFieldsFingerprint, installedBaseOf } from "./crm/data";
import { addDays, todayIso } from "./dates";
import { evaluate, type Evaluation } from "./engine/evaluate";
import type { ApprovalMatrix } from "./engine/reference";
import type { ApprovalRecord, ProposalInput } from "./engine/types";
import type { Proposal } from "./model";
import { RENDERED_SECTIONS } from "../pdf/sections";

export interface EvalOptions {
  today?: string;
  approvals?: ApprovalRecord[] | null;
  validUntil?: string;
  matrix?: ApprovalMatrix;
  crmFingerprint?: string;
}

/** Evaluates any configuration for an account with the governed reference data. */
export function evaluateInput(input: ProposalInput, opts: EvalOptions = {}): Evaluation {
  const today = opts.today ?? todayIso();
  const account = getAccount(input.accountId);
  if (!account) throw new Error(`Unknown account ${input.accountId}`);
  const current = crmFieldsFingerprint(account);
  return evaluate(input, {
    ref: REFERENCE,
    matrix: opts.matrix ?? DEFAULT_MATRIX,
    account,
    installed: installedBaseOf(account.id, today),
    today,
    crm: { syncedFingerprint: opts.crmFingerprint ?? current, currentFingerprint: current },
    approvals: opts.approvals ?? null,
    validUntil: opts.validUntil ?? addDays(today, 30),
    usedVersions: currentVersions(),
    renderedSections: [...RENDERED_SECTIONS],
    brandTokensLoaded: true,
  });
}

/** The approval records that apply to the proposal's current draft, if it is under or past review. */
export function reviewApprovals(p: Proposal): ApprovalRecord[] | null {
  const latest = p.versions[p.versions.length - 1];
  if (!latest) return null;
  if (p.status === "Draft") return null;
  return latest.approvals;
}

export function evaluateProposal(p: Proposal, today?: string): Evaluation {
  const latest = p.versions[p.versions.length - 1];
  const sealed = p.status !== "Draft" && latest;
  return evaluateInput(sealed ? latest.input : p.draft, {
    today,
    approvals: reviewApprovals(p),
    validUntil: sealed ? latest.snapshot.validUntil : undefined,
    matrix: p.matrix,
    crmFingerprint: p.crm.fingerprint,
  });
}


/** The snapshot of the current state: the sealed version, or a draft preview built exactly as sealing would. */
export function currentSnapshot(p: Proposal, ev: Evaluation, today: string = todayIso()): Snapshot {
  const latest = p.versions[p.versions.length - 1];
  if (p.status !== "Draft" && latest) return latest.snapshot;
  const acc = getAccount(p.accountId)!;
  return buildSnapshot({
    ref: p.ref,
    version: nextVersion(p.versions.map((v) => ({ version: v.version, sent: v.sent }))),
    issueDate: today,
    validUntil: addDays(today, 30),
    input: p.draft,
    priced: ev.priced,
    account: acc,
    contacts: contactsOf(acc.id),
    opportunity: getOpportunity(p.opportunityId)!,
    installed: installedBaseOf(acc.id, today),
    byoNoSla: ev.rules.some((r) => r.ruleId === "R07" && r.status === "warn"),
    versions: currentVersions(),
  });
}
