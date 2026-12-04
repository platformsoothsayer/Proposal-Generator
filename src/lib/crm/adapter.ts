import type { Account, Contact, InstalledService, Opportunity } from "../engine/types";

export interface SiteCoverage {
  block: string;
  coverage: "on-net" | "off-net" | "unknown";
  leadTimeDays: number | null;
  area: string | null;
  source: string;
}

/** The integration seam. Production adapters map Dynamics or Salesforce objects to these shapes. */
export interface CrmAdapter {
  readonly name: string;
  listOpportunities(): Promise<Opportunity[]>;
  getAccount(id: string): Promise<Account | null>;
  getContacts(accountId: string): Promise<Contact[]>;
  getInstalledBase(accountId: string): Promise<InstalledService[]>;
  getSiteCoverage(block: string): Promise<SiteCoverage>;
}

/** Field lineage shown in the wizard tooltips. */
export const FIELD_LINEAGE: Record<string, string> = {
  legalName: "Account.LegalName",
  legalNameAr: "Account.LegalNameArabic",
  cr: "Account.CommercialRegistrationNo",
  vat: "Account.VatAccountNo",
  address: "Account.RegisteredAddress",
  billingEntity: "Account.BillingEntity",
  segment: "Account.Segment",
  vertical: "Account.Industry",
  preferredLanguage: "Account.PreferredLanguage",
  pbxSipEnabled: "Account.PbxSipEnabled",
  contactName: "Contact.FullName",
  contactTitle: "Contact.JobTitle",
  contactEmail: "Contact.Email",
  opportunity: "Opportunity.Name",
  installedBase: "Asset (installed base)",
};
