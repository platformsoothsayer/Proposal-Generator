import type { CrmAdapter } from "./adapter";
import { DynamicsCrmAdapter } from "./dynamics.stub";
import { MockCrmAdapter } from "./mock";
import { SalesforceCrmAdapter } from "./salesforce.stub";

/** Selects the adapter from CRM_ADAPTER (default "mock"). */
export function getCrmAdapter(): CrmAdapter {
  switch ((process.env.CRM_ADAPTER ?? "mock").toLowerCase()) {
    case "dynamics":
      return new DynamicsCrmAdapter();
    case "salesforce":
      return new SalesforceCrmAdapter();
    default:
      return new MockCrmAdapter();
  }
}
