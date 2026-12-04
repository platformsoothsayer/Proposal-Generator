import { DEFAULT_MATRIX, REFERENCE, currentVersions, PRICEBOOK } from "@/lib/data";
import { account, crmFieldsFingerprint, installedBaseOf } from "@/lib/crm/data";
import { evaluate } from "@/lib/engine/evaluate";
import type { ApprovalRecord, ProposalInput } from "@/lib/engine/types";
import { price } from "@/lib/engine/pricing";
import { addDays } from "@/lib/dates";

export const TODAY = "2026-12-04";

export function deps(input: ProposalInput, approvals: ApprovalRecord[] | null = null, over: Partial<Parameters<typeof evaluate>[1]> = {}) {
  const acc = account(input.accountId)!;
  const fp = crmFieldsFingerprint(acc);
  return {
    ref: REFERENCE,
    matrix: DEFAULT_MATRIX,
    account: acc,
    installed: installedBaseOf(acc.id, TODAY),
    today: TODAY,
    crm: { syncedFingerprint: fp, currentFingerprint: fp },
    approvals,
    validUntil: addDays(TODAY, 30),
    usedVersions: currentVersions(),
    renderedSections: [...REFERENCE.templates.sections],
    brandTokensLoaded: true,
    ...over,
  };
}

export function run(input: ProposalInput, approvals: ApprovalRecord[] | null = null, over = {}) {
  return evaluate(input, deps(input, approvals, over));
}

export function priceOf(input: ProposalInput) {
  return price(input, PRICEBOOK, installedBaseOf(input.accountId, TODAY));
}

/** "1,149.692" -> 1149692 */
export const f = (s: string) => Math.round(Number(s.replace(/,/g, "")) * 1000);
