import type { CrmAdapter, SiteCoverage } from "./adapter";
import type { Account, Contact, InstalledService, Opportunity } from "../engine/types";

/**
 * Microsoft Dynamics 365 adapter (integration path, not active in the demo).
 *
 * Field mapping (Dataverse Web API):
 * | Studio field            | Dynamics entity.attribute                  |
 * | ----------------------- | ------------------------------------------ |
 * | Account.legalName       | account.name                               |
 * | Account.legalNameAr     | account.kt_legalnamearabic                 |
 * | Account.cr              | account.kt_crnumber                        |
 * | Account.vat             | account.kt_vataccountnumber                |
 * | Account.address         | account.address1_* (line1, line2, kt_block)|
 * | Account.billingEntity   | account.kt_billingentity                   |
 * | Account.pbxSipEnabled   | account.kt_pbxsipenabled                   |
 * | Contact.*               | contact.fullname, jobtitle, emailaddress1  |
 * | Opportunity.*           | opportunity.name, salesstage, kt_type      |
 * | InstalledService.*      | kt_installedservice (custom entity)        |
 */
export class DynamicsCrmAdapter implements CrmAdapter {
  readonly name = "dynamics";
  async listOpportunities(): Promise<Opportunity[]> {
    // TODO: GET {DYNAMICS_URL}/api/data/v9.2/opportunities?$filter=salesstage eq 'Proposal'
    throw new Error("DynamicsCrmAdapter is not configured in the demo build");
  }
  async getAccount(id: string): Promise<Account | null> {
    // TODO: GET /accounts({id})?$select=name,kt_crnumber,kt_vataccountnumber,...
    void id;
    throw new Error("DynamicsCrmAdapter is not configured in the demo build");
  }
  async getContacts(accountId: string): Promise<Contact[]> {
    // TODO: GET /contacts?$filter=_parentcustomerid_value eq {accountId}
    void accountId;
    throw new Error("DynamicsCrmAdapter is not configured in the demo build");
  }
  async getInstalledBase(accountId: string): Promise<InstalledService[]> {
    // TODO: GET /kt_installedservices?$filter=_kt_account_value eq {accountId}
    void accountId;
    throw new Error("DynamicsCrmAdapter is not configured in the demo build");
  }
  async getSiteCoverage(block: string): Promise<SiteCoverage> {
    // TODO: call the network inventory coverage service owned by Service Delivery
    void block;
    throw new Error("DynamicsCrmAdapter is not configured in the demo build");
  }
}
