import accountsJson from "../../../data/crm/accounts.json";
import contactsJson from "../../../data/crm/contacts.json";
import opportunitiesJson from "../../../data/crm/opportunities.json";
import installedJson from "../../../data/crm/installed-base.json";
import { addDays, todayIso } from "../dates";
import { canonicalJson, sha256Hex } from "../engine/fingerprint";
import type { Account, Contact, InstalledService, Opportunity } from "../engine/types";

export const ACCOUNTS = accountsJson as unknown as Account[];
export const CONTACTS = contactsJson as unknown as Contact[];
export const OPPORTUNITIES = opportunitiesJson as unknown as Opportunity[];
type RawInstalled = Omit<InstalledService, "endDate">;
const INSTALLED_RAW = installedJson as unknown as RawInstalled[];

export function account(id: string): Account | null {
  return ACCOUNTS.find((a) => a.id === id) ?? null;
}
export function contactsOf(accountId: string): Contact[] {
  return CONTACTS.filter((c) => c.accountId === accountId);
}
export function opportunity(id: string): Opportunity | null {
  return OPPORTUNITIES.find((o) => o.id === id) ?? null;
}
/** Installed base with end dates materialized relative to today, so the demo never goes stale. */
export function installedBaseOf(accountId: string, today: string = todayIso()): InstalledService[] {
  return INSTALLED_RAW.filter((s) => s.accountId === accountId).map((s) => ({ ...s, endDate: addDays(today, s.endsInDays) }));
}

/** Fingerprint of the legal fields that R16 compares at generation time. */
export function crmFieldsFingerprint(a: Pick<Account, "legalName" | "cr" | "vat" | "address" | "billingEntity">): string {
  return sha256Hex(canonicalJson({ legalName: a.legalName, cr: a.cr, vat: a.vat, address: a.address, billingEntity: a.billingEntity }));
}
