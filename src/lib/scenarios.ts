import { coverageForBlock, TEMPLATES } from "./data";
import { account as getAccount, contactsOf, installedBaseOf, opportunity as getOpportunity } from "./crm/data";
import type { Account, DiaConfig, InstalledService, Location, Opportunity, ProposalInput, SdwanConfig, Site, SipConfig } from "./engine/types";

export function defaultContent(opp: Opportunity, acc: Account): ProposalInput["content"] {
  return {
    letterVariant: TEMPLATES.variants.letter[opp.type][0],
    summaryVariant: TEMPLATES.variants.summary[opp.type][0],
    note: "",
    languages: [acc.preferredLanguage],
    includeRateCard: true,
  };
}

export function siteFromLocation(loc: Location, installed: InstalledService[], index: number): Site {
  const cov = coverageForBlock(loc.block);
  return {
    id: `S${index + 1}`,
    name: loc.name,
    nameAr: loc.nameAr,
    locationId: loc.id,
    address: { office: loc.office, building: loc.building, road: loc.road, block: loc.block, area: loc.area },
    coverage: cov.coverage,
    isHub: false,
    installedServiceIds: installed.filter((s) => s.locationId === loc.id).map((s) => s.id),
    dia: null,
    sdwan: null,
    sip: null,
  };
}

/** Empty draft for an opportunity: CRM data, default contacts, installed-base sites pre-listed. */
export function initialInput(opportunityId: string, today?: string): ProposalInput {
  const opp = getOpportunity(opportunityId);
  if (!opp) throw new Error(`Unknown opportunity ${opportunityId}`);
  const acc = getAccount(opp.accountId)!;
  const contacts = contactsOf(acc.id);
  const installed = installedBaseOf(acc.id, today);
  const installedLocations = acc.locations.filter((l) => installed.some((s) => s.locationId === l.id));
  return {
    accountId: acc.id,
    opportunityId: opp.id,
    decisionMakerId: contacts.find((c) => c.role === "Decision maker")?.id ?? null,
    billingContactId: contacts.find((c) => c.role === "Billing")?.id ?? null,
    term: 36,
    discountBp: 0,
    waiverRequested: false,
    pbxSipDeclared: false,
    sites: installedLocations.map((l, i) => siteFromLocation(l, installed, i)),
    content: defaultContent(opp, acc),
  };
}

export const newDia = (sku: DiaConfig["sku"], over: Partial<DiaConfig> = {}): DiaConfig => ({
  sku,
  lineType: "New",
  replacesServiceId: null,
  sla: "Standard",
  managedRouter: false,
  routerLineType: "New",
  customerCpe: false,
  ipBlocks: 0,
  ddos: false,
  backup: false,
  ...over,
});
export const newEdge = (edge: SdwanConfig["edge"], over: Partial<SdwanConfig> = {}): SdwanConfig => ({ edge, security: false, byoUnderlay: false, byoBandwidthMbps: 0, ...over });
export const newSip = (over: Partial<SipConfig> = {}): SipConfig => ({ channels: 10, did10: 0, did100: 0, portNumbers: 0, ...over });

/** Renewal or upgrade of an installed DIA service, keeping its options. */
export function renewalDia(ib: InstalledService, sku: DiaConfig["sku"] = ib.sku): DiaConfig {
  return newDia(sku, {
    lineType: sku === ib.sku ? "Continue" : "Upgrade",
    replacesServiceId: ib.id,
    sla: ib.sla,
    managedRouter: ib.managedRouter,
    routerLineType: ib.managedRouter ? "Continue" : "New",
    customerCpe: ib.customerCpe,
  });
}

function sitesFor(accountId: string, locationIds: string[], today?: string): Site[] {
  const acc = getAccount(accountId)!;
  const installed = installedBaseOf(accountId, today);
  return locationIds.map((id, i) => siteFromLocation(acc.locations.find((l) => l.id === id)!, installed, i));
}

/** Scenario A as configured in the brief: DIA 100, Premium SLA, router, 1 x /29, DDoS, 5G backup, 36 months, 3%. */
export function scenarioA(today?: string): ProposalInput {
  const input = initialInput("OPP-2026-0412", today);
  const [hq] = sitesFor("ACC-1001", ["LOC-1001-01"], today);
  hq.dia = newDia("KT-DIA-100", { sla: "Premium", managedRouter: true, ipBlocks: 1, ddos: true, backup: true });
  return { ...input, sites: [hq], term: 36, discountBp: 300 };
}

/** Scenario B: 6-site SD-WAN, hub at HQ on the installed DIA 200, five clinics on new DIA 50, 36 months. */
export function scenarioB(discountBp = 1000, today?: string): ProposalInput {
  const input = initialInput("OPP-2026-0398", today);
  const sites = sitesFor("ACC-1002", ["LOC-1002-01", "LOC-1002-02", "LOC-1002-03", "LOC-1002-04", "LOC-1002-05", "LOC-1002-06"], today);
  sites[0].isHub = true;
  sites[0].sdwan = newEdge("L", { security: true });
  for (const s of sites.slice(1)) {
    s.dia = newDia("KT-DIA-050");
    s.sdwan = newEdge("S", { security: true });
  }
  return { ...input, sites, term: 36, discountBp };
}

/** Scenario C: renewal with upgrade to DIA 200, Premium SLA, router continued, SIP 30 channels, DID100, port 40, 24 months, 5%. */
export function scenarioC(today?: string): ProposalInput {
  const input = initialInput("OPP-2026-0420", today);
  const [site] = sitesFor("ACC-1003", ["LOC-1003-01"], today);
  const ib = installedBaseOf("ACC-1003", today)[0];
  site.dia = { ...renewalDia(ib, "KT-DIA-200"), sla: "Premium" };
  site.sip = newSip({ channels: 30, did100: 1, portNumbers: 40 });
  return { ...input, sites: [site], term: 24, discountBp: 500, content: { ...input.content, languages: ["ar", "en"] } };
}
