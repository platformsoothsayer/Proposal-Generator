import { applyBp, roundHalfUp, BP } from "./money";
import type { Pricebook, PriceItem } from "./reference";
import type { InstalledService, Internal, Line, ProposalInput, Site, Term, Totals } from "./types";

export const CORE_EDGE_SKU = { S: "KT-SDW-S", M: "KT-SDW-M", L: "KT-SDW-L" } as const;
export const EDGE_SECURITY_SKU = { S: "KT-SDW-SEC-S", M: "KT-SDW-SEC-M", L: "KT-SDW-SEC-L" } as const;

export function termMultiplierBp(pb: Pricebook, term: Term): number {
  return pb.termMultipliersBp[String(term) as "12" | "24" | "36"];
}

/** Term-adjusted unit price: list x multiplier, rounded half up per unit. */
export function termUnit(listFils: number, multBp: number): number {
  return roundHalfUp(listFils * multBp, BP);
}

export function item(pb: Pricebook, sku: string): PriceItem {
  const it = pb.items[sku];
  if (!it) throw new Error(`SKU ${sku} is not in price book ${pb.version}`);
  return it;
}

/** SIP channel tier price (before term multiplier) for a total channel count. */
export function sipTierFils(pb: Pricebook, channels: number): number {
  const tiers = item(pb, "KT-SIP-CH").tiers ?? [];
  const tier = tiers.find((t) => channels >= t.minQty && (t.maxQty === null || channels <= t.maxQty));
  // Below the first tier the first tier price applies. R10 blocks such quantities.
  return (tier ?? tiers[0]).mrcFils;
}

export function bandwidthOf(pb: Pricebook, sku: string): number {
  return item(pb, sku).bandwidthMbps ?? 0;
}

export interface UnderlayInfo {
  kalaamDia: boolean;
  bandwidthMbps: number;
  source: "proposal" | "installed" | "byo" | "none";
}

export function installedDiaAtSite(site: Site, installed: InstalledService[]): InstalledService | undefined {
  return installed.find((s) => site.installedServiceIds.includes(s.id) && s.sku.startsWith("KT-DIA"));
}

/** What carries traffic at a site: a DIA in the proposal, an installed DIA, or a customer-provided underlay. */
export function underlayAt(pb: Pricebook, site: Site, installed: InstalledService[]): UnderlayInfo {
  if (site.sdwan?.byoUnderlay) return { kalaamDia: false, bandwidthMbps: site.sdwan.byoBandwidthMbps, source: "byo" };
  if (site.dia) return { kalaamDia: true, bandwidthMbps: bandwidthOf(pb, site.dia.sku), source: "proposal" };
  const ib = installedDiaAtSite(site, installed);
  if (ib) return { kalaamDia: true, bandwidthMbps: bandwidthOf(pb, ib.sku), source: "installed" };
  return { kalaamDia: false, bandwidthMbps: 0, source: "none" };
}

export function bundleEligibleSites(pb: Pricebook, input: ProposalInput, installed: InstalledService[]): Site[] {
  return input.sites.filter((s) => s.sdwan && underlayAt(pb, s, installed).kalaamDia);
}

function line(partial: Omit<Line, "waived" | "originalAmountFils" | "waiverReason" | "costFils"> & Partial<Line>): Line {
  return {
    waived: false,
    originalAmountFils: partial.amountFils,
    waiverReason: null,
    costFils: 0,
    ...partial,
  };
}

function cost(listFils: number, ratioBp: number | undefined, qty: number): number {
  return roundHalfUp(listFils * (ratioBp ?? 0) * qty, BP);
}

/**
 * Builds every priced line from the configuration. Order of lines is stable:
 * per site (DIA, SLA, options, off-net, SD-WAN, SIP), then per-customer lines,
 * then the bundle, then one-time charges.
 */
export function buildLines(input: ProposalInput, pb: Pricebook, installed: InstalledService[]): Line[] {
  const mult = termMultiplierBp(pb, input.term);
  const recurring: Line[] = [];
  const oneTime: Line[] = [];
  let anySdwan = false;

  for (const site of input.sites) {
    const sid = site.id;
    if (site.dia) {
      const d = site.dia;
      const core = item(pb, d.sku);
      const list = core.mrcFils ?? 0;
      const unit = termUnit(list, mult);
      const coreLine = line({
        key: `${sid}:${d.sku}`, sku: d.sku, family: "DIA", category: "core", siteId: sid, qty: 1,
        listUnitFils: list, unitFils: unit, amountFils: unit, recurring: true, type: d.lineType,
        costFils: cost(list, core.costRatioBp, 1),
      });
      recurring.push(coreLine);
      if (d.sla === "Premium") {
        const sla = item(pb, "KT-DIA-SLA-P");
        const amt = applyBp(coreLine.amountFils, sla.rateBp ?? pb.premiumSlaRateBp);
        const listSla = applyBp(list, sla.rateBp ?? pb.premiumSlaRateBp);
        recurring.push(line({
          key: `${sid}:KT-DIA-SLA-P`, sku: "KT-DIA-SLA-P", family: "DIA", category: "sla", siteId: sid, qty: 1,
          listUnitFils: amt, unitFils: amt, amountFils: amt, recurring: true, type: d.lineType === "New" ? "New" : d.lineType,
          costFils: roundHalfUp(listSla * (sla.costRatioBp ?? 0), BP),
        }));
      }
      const flat = (sku: string, qty: number, type: Line["type"] = "New") => {
        if (qty <= 0) return;
        const it = item(pb, sku);
        const u = it.mrcFils ?? 0;
        recurring.push(line({
          key: `${sid}:${sku}`, sku, family: it.family, category: it.kind === "offnet" ? "offnet" : "option", siteId: sid, qty,
          listUnitFils: u, unitFils: u, amountFils: u * qty, recurring: true, type, costFils: cost(u, it.costRatioBp, qty),
        }));
      };
      if (d.managedRouter) flat("KT-DIA-CPE", 1, d.routerLineType);
      flat("KT-DIA-IP8", d.ipBlocks);
      if (d.ddos) flat("KT-DIA-DDOS", 1);
      if (d.backup) {
        flat("KT-DIA-BKP", 1);
        const n = item(pb, "KT-DIA-BKP-NRC").nrcFils ?? 0;
        oneTime.push(line({ key: `${sid}:KT-DIA-BKP-NRC`, sku: "KT-DIA-BKP-NRC", family: "DIA", category: "nrc", siteId: sid, qty: 1, listUnitFils: n, unitFils: n, amountFils: n, recurring: false, type: "New" }));
      }
      if (site.coverage === "off-net") {
        flat("KT-OFFNET", 1, d.lineType === "New" ? "New" : "Continue");
        if (d.lineType === "New") {
          const n = item(pb, "KT-OFFNET-NRC").nrcFils ?? 0;
          oneTime.push(line({ key: `${sid}:KT-OFFNET-NRC`, sku: "KT-OFFNET-NRC", family: "DIA", category: "nrc", siteId: sid, qty: 1, listUnitFils: n, unitFils: n, amountFils: n, recurring: false, type: "New" }));
        }
      }
      if (d.lineType === "New") {
        const n = item(pb, "KT-DIA-INS").nrcFils ?? 0;
        let waiverReason: Line["waiverReason"] = null;
        if (input.term === 36) waiverReason = "auto36";
        else if (input.term === 24 && input.waiverRequested) waiverReason = "approved24";
        oneTime.push(line({
          key: `${sid}:KT-DIA-INS`, sku: "KT-DIA-INS", family: "DIA", category: "nrc", siteId: sid, qty: 1, listUnitFils: n, unitFils: n,
          amountFils: waiverReason ? 0 : n, originalAmountFils: n, waived: waiverReason !== null, waiverReason,
          recurring: false, type: waiverReason ? "Waived" : "New",
        }));
      }
    }

    if (site.sdwan) {
      anySdwan = true;
      const e = site.sdwan;
      const sku = CORE_EDGE_SKU[e.edge];
      const it = item(pb, sku);
      const list = it.mrcFils ?? 0;
      const unit = termUnit(list, mult);
      recurring.push(line({
        key: `${sid}:${sku}`, sku, family: "SDW", category: "core", siteId: sid, qty: 1, listUnitFils: list, unitFils: unit, amountFils: unit,
        recurring: true, type: "New", costFils: cost(list, it.costRatioBp, 1),
      }));
      if (e.security) {
        const ssku = EDGE_SECURITY_SKU[e.edge];
        const s = item(pb, ssku);
        const u = s.mrcFils ?? 0;
        recurring.push(line({ key: `${sid}:${ssku}`, sku: ssku, family: "SDW", category: "option", siteId: sid, qty: 1, listUnitFils: u, unitFils: u, amountFils: u, recurring: true, type: "New", costFils: cost(u, s.costRatioBp, 1) }));
      }
      if (e.byoUnderlay) {
        const b = item(pb, "KT-SDW-BYO");
        const u = b.mrcFils ?? 0;
        recurring.push(line({ key: `${sid}:KT-SDW-BYO`, sku: "KT-SDW-BYO", family: "SDW", category: "option", siteId: sid, qty: 1, listUnitFils: u, unitFils: u, amountFils: u, recurring: true, type: "New", costFils: cost(u, b.costRatioBp, 1) }));
      }
      const onb = item(pb, "KT-SDW-ONB").nrcFils ?? 0;
      oneTime.push(line({ key: `${sid}:KT-SDW-ONB`, sku: "KT-SDW-ONB", family: "SDW", category: "nrc", siteId: sid, qty: 1, listUnitFils: onb, unitFils: onb, amountFils: onb, recurring: false, type: "New" }));
    }

    if (site.sip) {
      const p = site.sip;
      if (p.channels > 0) {
        const it = item(pb, "KT-SIP-CH");
        const tier = sipTierFils(pb, p.channels);
        const unit = termUnit(tier, mult);
        recurring.push(line({
          key: `${sid}:KT-SIP-CH`, sku: "KT-SIP-CH", family: "SIP", category: "core", siteId: sid, qty: p.channels, listUnitFils: tier,
          unitFils: unit, amountFils: unit * p.channels, recurring: true, type: "New", costFils: cost(tier, it.costRatioBp, p.channels),
        }));
      }
      for (const [sku, qty] of [["KT-SIP-DID10", p.did10], ["KT-SIP-DID100", p.did100]] as const) {
        if (qty <= 0) continue;
        const it = item(pb, sku);
        const u = it.mrcFils ?? 0;
        recurring.push(line({ key: `${sid}:${sku}`, sku, family: "SIP", category: "option", siteId: sid, qty, listUnitFils: u, unitFils: u, amountFils: u * qty, recurring: true, type: "New", costFils: cost(u, it.costRatioBp, qty) }));
      }
      const setup = item(pb, "KT-SIP-SET").nrcFils ?? 0;
      oneTime.push(line({ key: `${sid}:KT-SIP-SET`, sku: "KT-SIP-SET", family: "SIP", category: "nrc", siteId: sid, qty: 1, listUnitFils: setup, unitFils: setup, amountFils: setup, recurring: false, type: "New" }));
      if (p.portNumbers > 0) {
        const port = item(pb, "KT-SIP-PORT").nrcFils ?? 0;
        oneTime.push(line({ key: `${sid}:KT-SIP-PORT`, sku: "KT-SIP-PORT", family: "SIP", category: "nrc", siteId: sid, qty: p.portNumbers, listUnitFils: port, unitFils: port, amountFils: port * p.portNumbers, recurring: false, type: "New" }));
      }
    }
  }

  if (anySdwan) {
    const o = item(pb, "KT-SDW-ORC");
    const u = o.mrcFils ?? 0;
    recurring.push(line({ key: `customer:KT-SDW-ORC`, sku: "KT-SDW-ORC", family: "SDW", category: "option", siteId: null, qty: 1, listUnitFils: u, unitFils: u, amountFils: u, recurring: true, type: "New", costFils: cost(u, o.costRatioBp, 1) }));
  }

  // Bundle: minus 7% of the term-adjusted SD-WAN edge lines, when enough SD-WAN sites ride on Kalaam DIA.
  if (bundleEligibleSites(pb, input, installed).length >= pb.bundleMinSites) {
    const edgeSum = recurring.filter((l) => l.family === "SDW" && l.category === "core").reduce((s, l) => s + l.amountFils, 0);
    const amt = -applyBp(edgeSum, item(pb, "KT-SDW-BND").rateBp ?? pb.bundleRateBp);
    recurring.push(line({ key: `customer:KT-SDW-BND`, sku: "KT-SDW-BND", family: "SDW", category: "bundle", siteId: null, qty: 1, listUnitFils: amt, unitFils: amt, amountFils: amt, recurring: true, type: "Bundle" }));
  }

  return [...recurring, ...oneTime];
}

export function computeTotals(lines: Line[], input: ProposalInput, pb: Pricebook): Totals {
  const rec = lines.filter((l) => l.recurring);
  const nrc = lines.filter((l) => !l.recurring);
  const sum = (ls: Line[], f: (l: Line) => number = (l) => l.amountFils) => ls.reduce((s, l) => s + f(l), 0);

  const mrcSubtotal = sum(rec);
  const offnetMrc = sum(rec.filter((l) => l.category === "offnet"));
  const discountBase = mrcSubtotal - offnetMrc;
  const discount = roundHalfUp(discountBase * input.discountBp, BP);
  const netMrc = mrcSubtotal - discount;
  const mrcVat = applyBp(netMrc, pb.vatRateBp);
  const nrcGross = sum(nrc, (l) => l.originalAmountFils);
  const nrcTotal = sum(nrc);
  const nrcVat = applyBp(nrcTotal, pb.vatRateBp);
  const term = input.term;
  const tcvExVat = netMrc * term + nrcTotal;
  const tcvVat = mrcVat * term + nrcVat;

  const cores = rec.filter((l) => l.category === "core");
  const listMrc = sum(rec.filter((l) => l.category !== "sla" && l.category !== "bundle"), (l) => (l.category === "core" ? l.listUnitFils * l.qty : l.amountFils));
  const termAdjustment = sum(cores) - sum(cores, (l) => l.listUnitFils * l.qty);

  return {
    currency: "BHD",
    term,
    listMrc,
    termAdjustment,
    slaTotal: sum(rec.filter((l) => l.category === "sla")),
    bundle: sum(rec.filter((l) => l.category === "bundle")),
    mrcSubtotal,
    offnetMrc,
    discountBase,
    discountBp: input.discountBp,
    discount,
    netMrc,
    mrcVat,
    mrcInclVat: netMrc + mrcVat,
    nrcGross,
    nrcWaived: nrcGross - nrcTotal,
    nrcTotal,
    nrcVat,
    nrcInclVat: nrcTotal + nrcVat,
    tcvExVat,
    tcvVat,
    tcvInclVat: tcvExVat + tcvVat,
  };
}

export function computeInternal(lines: Line[], totals: Totals): Internal {
  const monthlyCostFils = lines.filter((l) => l.recurring).reduce((s, l) => s + l.costFils, 0);
  const marginBp = totals.netMrc > 0 ? roundHalfUp((totals.netMrc - monthlyCostFils) * BP, totals.netMrc) : 0;
  return { monthlyCostFils, marginBp };
}

/** True when gross margin is strictly below the threshold, compared exactly in integers. */
export function marginBelow(totals: Totals, internal: Internal, thresholdBp: number): boolean {
  if (totals.netMrc <= 0) return true;
  return (totals.netMrc - internal.monthlyCostFils) * BP < thresholdBp * totals.netMrc;
}

export interface PriceResult {
  lines: Line[];
  totals: Totals;
  internal: Internal;
}

export function price(input: ProposalInput, pb: Pricebook, installed: InstalledService[]): PriceResult {
  const lines = buildLines(input, pb, installed);
  const totals = computeTotals(lines, input, pb);
  return { lines, totals, internal: computeInternal(lines, totals) };
}
