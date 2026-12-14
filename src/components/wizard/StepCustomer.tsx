"use client";
import { RefreshCw, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { account as getAccount, contactsOf, installedBaseOf, opportunity as getOpportunity } from "@/lib/crm/data";
import { FIELD_LINEAGE } from "@/lib/crm/adapter";
import { diffDays, todayIso } from "@/lib/dates";
import { CATALOG } from "@/lib/data";
import { useStudio } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select } from "@/components/ui/form";
import { CrmField, requestCrmCorrection, RuleMessage } from "@/components/app/common";
import { useWizard, fieldId } from "./context";
import { StepFooter } from "./Shell";

const TYPE_LABEL = { new: "New customer", expansion: "Expansion", renewal: "Renewal" } as const;

export function StepCustomer() {
  const { p, input, update, editable, ev, goTo } = useWizard();
  const refresh = useStudio((s) => s.refreshCrm);
  const acc = getAccount(p.accountId)!;
  const opp = getOpportunity(p.opportunityId)!;
  const contacts = contactsOf(acc.id);
  const installed = installedBaseOf(acc.id);
  const synced = p.crm.syncedAt;
  const r17 = ev.rules.find((r) => r.ruleId === "R17");
  const r16 = ev.rules.find((r) => r.ruleId === "R16");
  const addr = [acc.address.office, `Building ${acc.address.building}`, `Road ${acc.address.road}`, `Block ${acc.address.block}`, acc.address.area, acc.address.city].filter(Boolean).join(", ");
  const contactLabel = (id: string | null) => contacts.find((c) => c.id === id)?.name ?? "None";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Opportunity and account</CardTitle>
            <CardDescription>Pre-filled from the CRM and locked. Corrections happen in the CRM, the system of record.</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                refresh(p.id);
                toast.success("Refreshed from CRM", { description: "Account, contacts and installed base re-pulled and re-fingerprinted." });
              }}
              data-testid="refresh-crm"
              disabled={!editable}
            >
              <RefreshCw /> Refresh from CRM
            </Button>
          </div>
        </CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-2">
          <CrmField label="Opportunity" value={`${opp.name} (${opp.id})`} source={FIELD_LINEAGE.opportunity} syncedAt={synced} />
          <CrmField label="Opportunity type and stage" value={`${TYPE_LABEL[opp.type]}, stage ${opp.stage}`} source="Opportunity.Type, Opportunity.Stage" syncedAt={synced} />
          <CrmField label="Legal entity name" value={acc.legalName} source={FIELD_LINEAGE.legalName} syncedAt={synced} testId="crm-legal-name" />
          <CrmField label="Legal name (Arabic)" value={acc.legalNameAr} source={FIELD_LINEAGE.legalNameAr} syncedAt={synced} dir="rtl" />
          <CrmField label="CR number" value={acc.cr} source={FIELD_LINEAGE.cr} syncedAt={synced} testId="crm-cr" />
          <CrmField label="VAT account number" value={acc.vat} source={FIELD_LINEAGE.vat} syncedAt={synced} testId="crm-vat" />
          <CrmField label="Registered address" value={addr} source={FIELD_LINEAGE.address} syncedAt={synced} />
          <CrmField label="Billing entity" value={acc.billingEntity} source={FIELD_LINEAGE.billingEntity} syncedAt={synced} />
          <CrmField label="Segment and vertical" value={`${acc.segment}, ${acc.vertical}, ${acc.sizeBand}`} source={`${FIELD_LINEAGE.segment}, ${FIELD_LINEAGE.vertical}`} syncedAt={synced} />
          <CrmField label="Preferred proposal language" value={acc.preferredLanguage === "ar" ? "Arabic" : "English"} source={FIELD_LINEAGE.preferredLanguage} syncedAt={synced} />
          <CrmField label="PBX SIP-enabled" value={acc.pbxSipEnabled === null ? "Unknown" : acc.pbxSipEnabled ? "Yes" : "No"} source={FIELD_LINEAGE.pbxSipEnabled} syncedAt={synced} />
          <CrmField label="Customer since" value={acc.customerSinceYear ? String(acc.customerSinceYear) : acc.status} source="Account.CustomerSince" syncedAt={synced} />
          <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
            <button type="button" onClick={requestCrmCorrection} className="text-[13px] font-medium text-primary underline-offset-4 hover:underline" data-testid="request-correction">
              Request a CRM correction
            </button>
            {!acc.complete ? (
              <span className="flex items-center gap-1 text-[13px] text-warn">
                <AlertTriangle className="size-4" /> Incomplete CRM record. Preflight D1 blocks generation until the CRM is completed.
              </span>
            ) : null}
          </div>
          {r16 && r16.status !== "pass" ? <div className="sm:col-span-2"><RuleMessage ruleId="R16" status={r16.status} message={r16.findings[0].message} /></div> : null}
        </CardBody>
      </Card>

      <Card id={fieldId("contacts")}>
        <CardHeader>
          <div>
            <CardTitle>Contacts</CardTitle>
            <CardDescription>Choose from the CRM contacts of the account. A decision maker and a billing contact are required.</CardDescription>
          </div>
        </CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["decisionMakerId", "Decision maker (letter addressee)"],
              ["billingContactId", "Billing contact"],
            ] as const
          ).map(([key, label]) => {
            const c = contacts.find((x) => x.id === input[key]);
            return (
              <Field key={key} label={label} htmlFor={`sel-${key}`} hint={c ? `${c.title}, ${c.email}, ${c.phone}` : undefined}>
                <Select
                  id={`sel-${key}`}
                  value={input[key] ?? ""}
                  disabled={!editable}
                  data-testid={`select-${key}`}
                  onChange={(e) => update({ ...input, [key]: e.target.value || null }, { field: label, from: contactLabel(input[key]), to: contactLabel(e.target.value || null) })}
                >
                  <option value="">Select a contact</option>
                  {contacts.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}, {x.title} ({x.role})
                    </option>
                  ))}
                </Select>
              </Field>
            );
          })}
          {r17 && r17.status !== "pass" ? (
            <div className="sm:col-span-2">
              <RuleMessage ruleId="R17" status={r17.status} message={r17.findings[0].message} />
            </div>
          ) : null}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Installed base</CardTitle>
            <CardDescription>Existing Kalaam Telecom services for this account, from the CRM asset records.</CardDescription>
          </div>
        </CardHeader>
        {installed.length === 0 ? (
          <CardBody className="text-[14px] text-ink-3">No installed services. This is a new logo.</CardBody>
        ) : (
          <table className="w-full text-[14px]" data-testid="installed-base">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
                <th className="px-4 py-2 font-medium">Service</th>
                <th className="px-3 py-2 font-medium">Location</th>
                <th className="px-3 py-2 font-medium">SLA</th>
                <th className="px-3 py-2 font-medium">Contract end</th>
                <th className="px-4 py-2 font-medium">Renewal</th>
              </tr>
            </thead>
            <tbody>
              {installed.map((ib) => {
                const days = diffDays(todayIso(), ib.endDate);
                const due = days <= 90;
                const addressed = input.sites.some((s) => s.dia?.replacesServiceId === ib.id);
                const loc = acc.locations.find((l) => l.id === ib.locationId);
                const site = input.sites.find((s) => s.installedServiceIds.includes(ib.id));
                return (
                  <tr key={ib.id} className="border-b border-line">
                    <td className="px-4 py-2">
                      <span className="font-mono text-[13px]">{ib.sku}</span> {CATALOG.items[ib.sku]?.short}
                      <div className="text-[12px] text-ink-3">{ib.managedRouter ? "Managed router" : ib.customerCpe ? "Customer-managed CPE" : ""}</div>
                    </td>
                    <td className="px-3 py-2">{loc?.name ?? "Not mapped"}</td>
                    <td className="px-3 py-2">{ib.sla}</td>
                    <td className="tabular px-3 py-2">
                      {ib.endDate} <span className="text-ink-3">({days} days)</span>
                    </td>
                    <td className="px-4 py-2">
                      {addressed ? (
                        <Badge tone="ok">In this proposal</Badge>
                      ) : due ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="warn">R20 renewal due</Badge>
                          {site ? (
                            <Button size="sm" variant="secondary" onClick={() => goTo(3, { field: `renewal`, siteId: site.id })} data-testid={`renewal-prompt-${ib.id}`}>
                              Add renewal line
                            </Button>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[13px] text-ink-3">Not due</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>
      <StepFooter />
    </div>
  );
}
