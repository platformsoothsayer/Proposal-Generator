import { bandwidthOf, item, underlayAt } from "./pricing";
import type { Pricebook, RuleDef, RuleSet } from "./reference";
import type { Account, ApproverRole, Family, InstalledService, ProposalInput, RuleFinding, RuleOutcome } from "./types";

export interface RuleFacts {
  input: ProposalInput;
  pricebook: Pricebook;
  account: Account;
  installed: InstalledService[];
  /** ISO date (YYYY-MM-DD) used for date-based rules. */
  today: string;
  approvedRoles: ApproverRole[];
  crm: { syncedFingerprint: string; currentFingerprint: string };
}

type Evaluation = { applicable: boolean; findings: (RuleFinding & { level?: "warn" | "block" })[] };
type Evaluator = (rule: RuleDef, f: RuleFacts) => Evaluation;

const NA: Evaluation = { applicable: false, findings: [] };
const ok: Evaluation = { applicable: true, findings: [] };
const num = (v: unknown, fallback: number) => (typeof v === "number" ? v : fallback);

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.UTC(+fromIso.slice(0, 4), +fromIso.slice(5, 7) - 1, +fromIso.slice(8, 10));
  const b = Date.UTC(+toIso.slice(0, 4), +toIso.slice(5, 7) - 1, +toIso.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

export function familiesIn(input: ProposalInput): Family[] {
  const fams = new Set<Family>();
  for (const s of input.sites) {
    if (s.dia) fams.add("DIA");
    if (s.sdwan) fams.add("SDW");
    if (s.sip) fams.add("SIP");
  }
  return [...fams];
}

export function minimumTermFor(input: ProposalInput, pb: Pricebook): number {
  return familiesIn(input).reduce((m, f) => Math.max(m, pb.minimumTermMonths[f]), 0);
}

export function renewalDue(f: RuleFacts, withinDays: number): InstalledService[] {
  const addressed = new Set(f.input.sites.map((s) => s.dia?.replacesServiceId).filter(Boolean) as string[]);
  return f.installed.filter((ib) => {
    const days = daysBetween(f.today, ib.endDate);
    return days >= 0 && days <= withinDays && !addressed.has(ib.id);
  });
}

/** One evaluator per rule check. Parameters and texts come from data/rules.json. */
export const EVALUATORS: Record<string, Evaluator> = {
  ddosMinBandwidth: (rule, f) => {
    const min = num(rule.params.minBandwidthMbps, 100);
    const sites = f.input.sites.filter((s) => s.dia?.ddos);
    if (sites.length === 0) return NA;
    return { applicable: true, findings: sites.filter((s) => bandwidthOf(f.pricebook, s.dia!.sku) < min).map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  sdwanNoRouter: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.sdwan);
    if (sites.length === 0) return NA;
    return { applicable: true, findings: sites.filter((s) => s.dia?.managedRouter).map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  diaTermination: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.dia);
    if (sites.length === 0) return NA;
    const findings: Evaluation["findings"] = [];
    for (const s of sites) {
      const d = s.dia!;
      if (d.managedRouter || s.sdwan) continue;
      if (d.customerCpe) findings.push({ message: rule.warnMessage ?? rule.message, siteId: s.id, field: rule.field, level: "warn" });
      else findings.push({ message: rule.message, siteId: s.id, field: rule.field });
    }
    return { applicable: true, findings };
  },
  sdwanTopology: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.sdwan);
    if (sites.length === 0) return NA;
    const hubs = sites.filter((s) => s.isHub);
    const minSites = num(rule.params.minSites, 3);
    const hubEdge = String(rule.params.hubEdge ?? "L");
    if (sites.length >= minSites && hubs.length === 1 && hubs[0].sdwan!.edge === hubEdge) return ok;
    const detail = `${sites.length} SD-WAN site${sites.length === 1 ? "" : "s"}, ${hubs.length} hub${hubs.length === 1 ? "" : "s"}${hubs.length === 1 && hubs[0].sdwan!.edge !== hubEdge ? " without a Large edge" : ""}.`;
    return { applicable: true, findings: [{ message: `${rule.message} Currently ${detail}`, siteId: hubs[0]?.id ?? sites[0].id, field: rule.field }] };
  },
  edgeCapacity: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.sdwan);
    if (sites.length === 0) return NA;
    const findings: RuleFinding[] = [];
    for (const s of sites) {
      const max = item(f.pricebook, `KT-SDW-${s.sdwan!.edge}`).maxUnderlayMbps ?? 0;
      const u = underlayAt(f.pricebook, s, f.installed);
      if (u.bandwidthMbps > max) findings.push({ message: `${rule.message} Underlay ${u.bandwidthMbps} Mbps, edge ${s.sdwan!.edge} supports up to ${max} Mbps.`, siteId: s.id, field: rule.field });
    }
    return { applicable: true, findings };
  },
  sdwanUnderlay: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.sdwan);
    if (sites.length === 0) return NA;
    return { applicable: true, findings: sites.filter((s) => underlayAt(f.pricebook, s, f.installed).source === "none").map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  byoNoSla: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.sdwan?.byoUnderlay);
    if (sites.length === 0) return NA;
    return { applicable: true, findings: sites.map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  sipAccess: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.sip);
    if (sites.length === 0) return NA;
    return { applicable: true, findings: sites.filter((s) => !underlayAt(f.pricebook, { ...s, sdwan: null }, f.installed).kalaamDia).map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  sipPbx: (rule, f) => {
    if (!f.input.sites.some((s) => s.sip)) return NA;
    if (f.account.pbxSipEnabled === true || f.input.pbxSipDeclared) return ok;
    return { applicable: true, findings: [{ message: rule.message, siteId: f.input.sites.find((s) => s.sip)!.id, field: rule.field }] };
  },
  sipCapacity: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.sip);
    if (sites.length === 0) return NA;
    const multiple = num(rule.params.multipleOf, 10);
    const min = num(rule.params.minChannels, 10);
    const findings: RuleFinding[] = [];
    for (const s of sites) {
      const p = s.sip!;
      if (p.channels < min || p.channels % multiple !== 0) findings.push({ message: `SIP channels must be a multiple of ${multiple}, minimum ${min}. Currently ${p.channels}.`, siteId: s.id, field: "channels" });
      const capacity = p.did10 * 10 + p.did100 * 100 + f.account.existingKalaamNumbers;
      if (p.portNumbers > capacity) findings.push({ message: `Ported numbers (${p.portNumbers}) exceed the direct dial capacity (${capacity}). Add a number block.`, siteId: s.id, field: "portNumbers" });
    }
    return { applicable: true, findings };
  },
  ipBlocks: (rule, f) => {
    const max = num(rule.params.max, 4);
    const sites = f.input.sites.filter((s) => s.dia);
    if (sites.length === 0) return NA;
    return { applicable: true, findings: sites.filter((s) => s.dia!.ipBlocks > max).map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  minimumTerm: (rule, f) => {
    if (f.input.sites.every((s) => !s.dia && !s.sdwan && !s.sip)) return NA;
    const min = minimumTermFor(f.input, f.pricebook);
    if (f.input.term >= min) return ok;
    return { applicable: true, findings: [{ message: `${rule.message} Minimum ${min} months, selected ${f.input.term} months.`, siteId: null, field: rule.field }] };
  },
  maxDiscount: (rule, f) => {
    const max = num(rule.params.maxBp, 2000);
    return f.input.discountBp > max ? { applicable: true, findings: [{ message: rule.message, siteId: null, field: rule.field }] } : ok;
  },
  offnetSite: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.coverage === "off-net" && s.dia);
    if (sites.length === 0) return NA;
    return { applicable: true, findings: sites.map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  premiumOffnet: (rule, f) => {
    const sites = f.input.sites.filter((s) => s.coverage === "off-net" && s.dia?.sla === "Premium");
    if (sites.length === 0) return NA;
    if (f.approvedRoles.includes("service-delivery")) return ok;
    return { applicable: true, findings: sites.map((s) => ({ message: rule.message, siteId: s.id, field: rule.field })) };
  },
  crmMatch: (rule, f) => (f.crm.syncedFingerprint === f.crm.currentFingerprint ? ok : { applicable: true, findings: [{ message: rule.message, siteId: null, field: rule.field }] }),
  contacts: (rule, f) => (f.input.decisionMakerId && f.input.billingContactId ? ok : { applicable: true, findings: [{ message: rule.message, siteId: null, field: rule.field }] }),
  commitmentLanguage: (rule, f) => {
    const terms = (rule.params.terms as string[]) ?? [];
    const hits = findCommitmentTerms(f.input.content.note, terms);
    return hits.length === 0 ? ok : { applicable: true, findings: [{ message: `${rule.message} Found: ${hits.map((h) => `"${h}"`).join(", ")}.`, siteId: null, field: rule.field }] };
  },
  noteLength: (rule, f) => {
    const max = num(rule.params.maxChars, 600);
    const n = [...f.input.content.note].length;
    return n > max ? { applicable: true, findings: [{ message: `${rule.message} ${n} characters.`, siteId: null, field: rule.field }] } : ok;
  },
  renewalDue: (rule, f) => {
    const due = renewalDue(f, num(rule.params.withinDays, 90));
    if (f.installed.length === 0) return NA;
    return {
      applicable: true,
      findings: due.map((ib) => {
        const site = f.input.sites.find((s) => s.installedServiceIds.includes(ib.id));
        return { message: `${rule.message} ${ib.sku} ends on ${ib.endDate}.`, siteId: site?.id ?? null, field: `renewal:${ib.id}` };
      }),
    };
  },
};

export function findCommitmentTerms(note: string, terms: string[]): string[] {
  const lower = note.toLowerCase();
  const hits: string[] = [];
  for (const t of terms) {
    const tl = t.toLowerCase();
    if (/^[a-z0-9% -]+$/.test(tl)) {
      const re = new RegExp(`(^|[^a-z])${tl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z])`, "i");
      if (re.test(lower)) hits.push(t);
    } else if (note.includes(t)) {
      hits.push(t);
    }
  }
  return hits;
}

export function evaluateRules(ruleSet: RuleSet, facts: RuleFacts): RuleOutcome[] {
  return ruleSet.rules.map((rule) => {
    const evaluator = EVALUATORS[rule.check];
    if (!evaluator) throw new Error(`No evaluator registered for rule check "${rule.check}" (${rule.id})`);
    const res = evaluator(rule, facts);
    let status: RuleOutcome["status"] = "pass";
    if (res.findings.length > 0) {
      const anyBlock = res.findings.some((x) => (x.level ?? (rule.severity === "Block" ? "block" : "warn")) === "block");
      status = anyBlock ? "block" : "warn";
    }
    return {
      ruleId: rule.id,
      severity: rule.severity,
      defectClass: rule.defectClass,
      owner: rule.owner,
      status,
      applicable: res.applicable,
      findings: res.findings.map(({ message, siteId, field }) => ({ message, siteId, field })),
      step: rule.step,
      resolvedByApproval: rule.resolvedByApproval === true,
    };
  });
}

export function ruleById(outcomes: RuleOutcome[], id: string): RuleOutcome | undefined {
  return outcomes.find((o) => o.ruleId === id);
}
