import type { CrmAdapter, SiteCoverage } from "./adapter";
import type { Account, Contact, InstalledService, Opportunity } from "../engine/types";

/**
 * Salesforce adapter (integration path, not active in the demo).
 *
 * Field mapping (REST API, SOQL):
 * | Studio field            | Salesforce object.field                   |
 * | ----------------------- | ----------------------------------------- |
 * | Account.legalName       | Account.Name                              |
 * | Account.legalNameAr     | Account.Legal_Name_Arabic__c              |
 * | Account.cr              | Account.CR_Number__c                      |
 * | Account.vat             | Account.VAT_Account_Number__c             |
 * | Account.address         | Account.BillingAddress + Block__c         |
 * | Account.billingEntity   | Account.Billing_Entity__c                 |
 * | Account.pbxSipEnabled   | Account.PBX_SIP_Enabled__c                |
 * | Contact.*               | Contact.Name, Title, Email                |
 * | Opportunity.*           | Opportunity.Name, StageName, Type         |
 * | InstalledService.*      | Asset (Product2.ProductCode, UsageEndDate)|
 */
export class SalesforceCrmAdapter implements CrmAdapter {
  readonly name = "salesforce";
  async listOpportunities(): Promise<Opportunity[]> {
    // TODO: SELECT Id, Name, StageName, Type FROM Opportunity WHERE StageName = 'Proposal'
    throw new Error("SalesforceCrmAdapter is not configured in the demo build");
  }
  async getAccount(id: string): Promise<Account | null> {
    // TODO: SELECT Name, CR_Number__c, VAT_Account_Number__c, ... FROM Account WHERE Id = :id
    void id;
    throw new Error("SalesforceCrmAdapter is not configured in the demo build");
  }
  async getContacts(accountId: string): Promise<Contact[]> {
    // TODO: SELECT Name, Title, Email, Phone FROM Contact WHERE AccountId = :accountId
    void accountId;
    throw new Error("SalesforceCrmAdapter is not configured in the demo build");
  }
  async getInstalledBase(accountId: string): Promise<InstalledService[]> {
    // TODO: SELECT Product2.ProductCode, UsageEndDate FROM Asset WHERE AccountId = :accountId
    void accountId;
    throw new Error("SalesforceCrmAdapter is not configured in the demo build");
  }
  async getSiteCoverage(block: string): Promise<SiteCoverage> {
    // TODO: call the network inventory coverage service owned by Service Delivery
    void block;
    throw new Error("SalesforceCrmAdapter is not configured in the demo build");
  }
}
