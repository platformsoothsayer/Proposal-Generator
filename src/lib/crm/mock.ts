import { coverageForBlock, COVERAGE } from "../data";
import type { CrmAdapter, SiteCoverage } from "./adapter";
import { ACCOUNTS, CONTACTS, installedBaseOf, OPPORTUNITIES } from "./data";

/** Mock CRM backed by data/crm/*.json, shaped like a Dynamics-style REST API. */
export class MockCrmAdapter implements CrmAdapter {
  readonly name = "mock";
  async listOpportunities() {
    return OPPORTUNITIES;
  }
  async getAccount(id: string) {
    return ACCOUNTS.find((a) => a.id === id) ?? null;
  }
  async getContacts(accountId: string) {
    return CONTACTS.filter((c) => c.accountId === accountId);
  }
  async getInstalledBase(accountId: string) {
    return installedBaseOf(accountId);
  }
  async getSiteCoverage(block: string): Promise<SiteCoverage> {
    return { block, ...coverageForBlock(block), source: `Coverage ${COVERAGE.version}` };
  }
}
