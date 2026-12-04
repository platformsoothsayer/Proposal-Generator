import { fingerprint } from "./fingerprint";
import type { PriceResult } from "./pricing";
import type { Account, Contact, InstalledService, Opportunity, ProposalInput, Snapshot } from "./types";

export interface SnapshotParts {
  ref: string;
  version: string;
  issueDate: string;
  validUntil: string;
  input: ProposalInput;
  priced: PriceResult;
  account: Account;
  contacts: Contact[];
  opportunity: Opportunity;
  installed: InstalledService[];
  byoNoSla: boolean;
  versions: Snapshot["versions"];
}

const blankContact = { name: "", nameAr: "", title: "", titleAr: "", email: "", phone: "" };
function pickContact(contacts: Contact[], id: string | null) {
  const c = contacts.find((x) => x.id === id);
  return c ? { name: c.name, nameAr: c.nameAr, title: c.title, titleAr: c.titleAr, email: c.email, phone: c.phone } : blankContact;
}

/**
 * The immutable content of a version. Internal figures (cost, margin) are
 * deliberately excluded, so they can never reach the customer document.
 */
export function buildSnapshot(p: SnapshotParts): Snapshot {
  const a = p.account;
  return {
    ref: p.ref,
    version: p.version,
    issueDate: p.issueDate,
    validUntil: p.validUntil,
    opportunity: { id: p.opportunity.id, name: p.opportunity.name, nameAr: p.opportunity.nameAr, type: p.opportunity.type },
    customer: {
      id: a.id,
      legalName: a.legalName,
      legalNameAr: a.legalNameAr,
      shortName: a.shortName,
      cr: a.cr,
      vat: a.vat,
      address: { office: a.address.office, building: a.address.building, road: a.address.road, block: a.address.block, area: a.address.area, city: a.address.city },
      billingEntity: a.billingEntity,
      segment: a.segment,
      vertical: a.vertical,
      customerSinceYear: a.customerSinceYear,
    },
    contacts: { decisionMaker: pickContact(p.contacts, p.input.decisionMakerId), billing: pickContact(p.contacts, p.input.billingContactId) },
    term: p.input.term,
    discountBp: p.input.discountBp,
    sites: p.input.sites,
    installedBase: p.installed.map((s) => ({ id: s.id, sku: s.sku, locationId: s.locationId, sla: s.sla, endDate: s.endDate })),
    lines: p.priced.lines.map((l) => ({
      key: l.key,
      sku: l.sku,
      family: l.family,
      category: l.category,
      siteId: l.siteId,
      qty: l.qty,
      listUnitFils: l.listUnitFils,
      unitFils: l.unitFils,
      amountFils: l.amountFils,
      recurring: l.recurring,
      type: l.type,
      waived: l.waived,
      originalAmountFils: l.originalAmountFils,
      waiverReason: l.waiverReason,
    })),
    totals: p.priced.totals,
    content: p.input.content,
    byoNoSla: p.byoNoSla,
    versions: p.versions,
  };
}

export function snapshotFingerprint(s: Snapshot): string {
  return fingerprint(s);
}
