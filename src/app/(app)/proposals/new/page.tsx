"use client";
import Link from "next/link";
import { Mail, Play } from "lucide-react";
import { OPPORTUNITIES, account } from "@/lib/crm/data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { InfoNote } from "@/components/app/common";
import { useStartProposal } from "@/components/app/useStart";

export default function NewProposalPage() {
  const start = useStartProposal();
  return (
    <div className="space-y-4">
      <PageHeader
        title="New proposal"
        description="Pick the CRM opportunity. The wizard replaces Word and Excel: the account manager selects, and never edits a document."
        actions={
          <Button asChild variant="secondary">
            <Link href="/intake">
              <Mail /> Start from a customer request
            </Link>
          </Button>
        }
      />
      <InfoNote>Opportunities are read from the CRM through the adapter at /api/crm/opportunities. Only the three accounts at Proposal stage have complete CRM data in this demo. Other accounts show how incomplete records are blocked by preflight (D1).</InfoNote>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Opportunity picker</CardTitle>
            <CardDescription>All open opportunities owned by the Account Manager role.</CardDescription>
          </div>
        </CardHeader>
        <table className="w-full text-[14px]" data-testid="opportunity-picker">
          <thead>
            <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
              <th className="px-4 py-2 font-medium">Opportunity</th>
              <th className="px-3 py-2 font-medium">Account</th>
              <th className="px-3 py-2 font-medium">Stage</th>
              <th className="px-3 py-2 font-medium">CRM data</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {OPPORTUNITIES.map((o) => {
              const acc = account(o.accountId)!;
              return (
                <tr key={o.id} className="border-b border-line">
                  <td className="px-4 py-2">
                    <div className="font-medium">{o.name}</div>
                    <div className="font-mono text-[12px] text-ink-3">{o.id}</div>
                  </td>
                  <td className="px-3 py-2">{acc.legalName}</td>
                  <td className="px-3 py-2">
                    <Badge tone={o.stage === "Proposal" ? "accent" : "neutral"}>{o.stage}</Badge>
                  </td>
                  <td className="px-3 py-2">{acc.complete ? <Badge tone="ok">Complete</Badge> : <Badge tone="warn">Incomplete record</Badge>}</td>
                  <td className="px-4 py-2 text-right">
                    <Button size="sm" variant={o.stage === "Proposal" ? "primary" : "secondary"} onClick={() => start(o.id)} data-testid={`new-start-${o.id}`}>
                      <Play /> Start proposal
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
