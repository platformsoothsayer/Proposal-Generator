import { account as getAccount, installedBaseOf, OPPORTUNITIES } from "../crm/data";
import { PRICEBOOK, coverageForBlock } from "../data";
import { DIA_SKUS, type DiaSku, type EdgeSize, type ProposalInput, type Site } from "../engine/types";
import { initialInput, newDia, newEdge, newSip, renewalDia, siteFromLocation } from "../scenarios";
import type { Extraction } from "./schema";

/** Smallest catalog bandwidth that meets the request. */
export function diaSkuFor(mbps: number | null): DiaSku {
  if (!mbps) return "KT-DIA-100";
  return DIA_SKUS.find((s) => (PRICEBOOK.items[s].bandwidthMbps ?? 0) >= mbps) ?? "KT-DIA-1G";
}
function edgeFor(mbps: number, hub: boolean): EdgeSize {
  if (hub) return "L";
  return mbps <= 100 ? "S" : mbps <= 500 ? "M" : "L";
}

export interface Prefill {
  input: ProposalInput;
  opportunityId: string;
  defaults: string[];
}

/**
 * Turns an extraction into a draft configuration for the matched CRM account.
 * Prices are never taken from the email: the price book prices the draft.
 */
export function prefillFromExtraction(x: Extraction, today?: string): Prefill {
  if (!x.account) throw new Error("No matching CRM account");
  const acc = getAccount(x.account.accountId)!;
  const opp = OPPORTUNITIES.find((o) => o.accountId === acc.id && o.stage === "Proposal") ?? OPPORTUNITIES.find((o) => o.accountId === acc.id);
  if (!opp) throw new Error(`No open opportunity for ${acc.legalName} in the CRM`);
  const base = initialInput(opp.id, today);
  const installed = installedBaseOf(acc.id, today);
  const c = x.config;
  const defaults: string[] = [];
  let sites: Site[] = [...base.sites];

  const ensureLocation = (pred: (l: (typeof acc.locations)[number]) => boolean) => {
    const loc = acc.locations.find(pred);
    if (!loc) return null;
    let s = sites.find((x2) => x2.locationId === loc.id);
    if (!s) {
      s = { ...siteFromLocation(loc, installed, sites.length), id: `S${sites.length + 1}` };
      sites.push(s);
    }
    return s;
  };

  if (c.services.includes("SDW")) {
    // Head office first (installed base or a location named head office or HQ), then each requested area.
    const hq = sites[0] ?? ensureLocation((l) => /hq|head/i.test(l.name)) ?? ensureLocation(() => true);
    for (const area of c.siteAreas) ensureLocation((l) => l.area === area);
    sites = sites.map((s) => {
      const isHub = s === hq;
      const ib = installed.find((i) => s.installedServiceIds.includes(i.id));
      const dia = isHub && ib ? null : newDia(diaSkuFor(c.bandwidthMbps), { managedRouter: false });
      const under = dia ? PRICEBOOK.items[dia.sku].bandwidthMbps ?? 0 : ib ? PRICEBOOK.items[ib.sku].bandwidthMbps ?? 0 : 0;
      return { ...s, isHub, dia, sdwan: newEdge(edgeFor(under, isHub), { security: c.security }) };
    });
    defaults.push("Hub at the head office with a Large edge (rule R04).", "Clinic circuits terminate on the SD-WAN edge, so no managed router (rule R02).");
  } else {
    let site = sites[0];
    if (!site) {
      site = (c.block ? ensureLocation((l) => l.block === c.block) : null) ?? ensureLocation((l) => c.siteAreas.includes(l.area)) ?? ensureLocation(() => true)!;
    }
    if (!site && c.block) {
      const cov = coverageForBlock(c.block);
      site = { id: "S1", name: "Site 1", nameAr: "", locationId: null, address: { office: "", building: "", road: "", block: c.block, area: cov.area ?? "" }, coverage: cov.coverage, isHub: false, installedServiceIds: [], dia: null, sdwan: null, sip: null };
      sites.push(site);
    }
    if (site) {
      const ib = installed.find((i) => site.installedServiceIds.includes(i.id));
      let dia = site.dia;
      if (c.services.includes("DIA") || c.renewal || c.upgrade) {
        if (ib && (c.renewal || c.upgrade)) {
          dia = renewalDia(ib, c.bandwidthMbps ? diaSkuFor(c.bandwidthMbps) : ib.sku);
          if (ib.managedRouter) defaults.push("Managed router continued from the installed service.");
        } else {
          dia = newDia(diaSkuFor(c.bandwidthMbps), { managedRouter: true });
          defaults.push("Managed router added as the termination device (rule R03).");
        }
        dia = { ...dia, sla: c.premiumSla ? "Premium" : dia.sla, ddos: c.ddos && (PRICEBOOK.items[dia.sku].bandwidthMbps ?? 0) >= 100, backup: c.backup };
      }
      const sip = c.services.includes("SIP") ? newSip({ channels: Math.max(10, Math.ceil((c.channels ?? 10) / 10) * 10), did100: c.didBlock || (c.portNumbers ?? 0) > 0 ? 1 : 0, portNumbers: c.portNumbers ?? 0 }) : site.sip;
      if (sip && c.didBlock) defaults.push("A new number block maps to one block of 100 direct dial numbers.");
      sites = sites.map((s) => (s.id === site!.id ? { ...s, dia, sip } : s));
    }
  }

  const languages: ProposalInput["content"]["languages"] = c.outputLanguage === "both" ? ["en", "ar"] : c.outputLanguage ? [c.outputLanguage] : base.content.languages;
  const discountBp = c.discountPct !== null ? Math.round((c.discountPct * 100) / 50) * 50 : 0;
  return {
    opportunityId: opp.id,
    defaults,
    input: { ...base, sites, term: c.termMonths ?? base.term, discountBp, content: { ...base.content, languages } },
  };
}
