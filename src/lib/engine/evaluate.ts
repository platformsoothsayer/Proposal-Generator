import { routeApprovals, type ApprovalRouting } from "./approvals";
import { runPreflight } from "./preflight";
import { price, type PriceResult } from "./pricing";
import type { ApprovalMatrix, ReferenceData } from "./reference";
import { evaluateRules } from "./rules";
import type { Account, ApprovalRecord, InstalledService, PreflightResult, ProposalInput, RuleOutcome } from "./types";

export interface EvaluationDeps {
  ref: ReferenceData;
  matrix: ApprovalMatrix;
  account: Account;
  installed: InstalledService[];
  today: string;
  crm: { syncedFingerprint: string; currentFingerprint: string };
  approvals: ApprovalRecord[] | null;
  validUntil: string;
  usedVersions: { template: string; clauseLibrary: string; priceBook: string; slaAnnex: string; brandTokens: string };
  renderedSections: string[];
  brandTokensLoaded: boolean;
}

export interface Evaluation {
  priced: PriceResult;
  rules: RuleOutcome[];
  routing: ApprovalRouting;
  preflight: PreflightResult;
}

/** One pass of the whole engine: price, rules, approval routing and preflight. Pure. */
export function evaluate(input: ProposalInput, deps: EvaluationDeps): Evaluation {
  const priced = price(input, deps.ref.pricebook, deps.installed);
  const approved = (deps.approvals ?? []).filter((a) => a.status === "Approved" || a.status === "CarriedForward").map((a) => a.role);
  const rules = evaluateRules(deps.ref.rules, {
    input,
    pricebook: deps.ref.pricebook,
    account: deps.account,
    installed: deps.installed,
    today: deps.today,
    approvedRoles: approved,
    crm: deps.crm,
  });
  const routing = routeApprovals(input, priced, deps.matrix);
  const preflight = runPreflight({
    ref: deps.ref,
    input,
    priced,
    rules,
    routing,
    approvals: deps.approvals,
    customer: deps.account,
    usedVersions: deps.usedVersions,
    validUntil: deps.validUntil,
    today: deps.today,
    renderedSections: deps.renderedSections,
    brandTokensLoaded: deps.brandTokensLoaded,
  });
  return { priced, rules, routing, preflight };
}
