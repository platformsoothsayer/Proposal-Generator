"use client";
import Link from "next/link";
import { ArrowRight, Inbox, Mail, Play } from "lucide-react";
import { OPPORTUNITIES, account } from "@/lib/crm/data";
import { pipelineBucket, type PipelineBucket } from "@/lib/engine/status";
import { ROLE_LABEL } from "@/lib/model";
import { useStudio } from "@/lib/store";
import { actionableFor } from "@/lib/hooks";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { ProposalTable } from "@/components/app/ProposalTable";
import { useRows } from "@/components/app/rows";
import { useStartProposal } from "@/components/app/useStart";
import { StatusBadge } from "@/components/app/common";

const BUCKETS: PipelineBucket[] = ["Draft", "Awaiting approval", "Ready", "Sent", "Accepted"];
const TYPE_LABEL = { new: "New customer", expansion: "Expansion", renewal: "Renewal" } as const;

export default function HomePage() {
  const role = useStudio((s) => s.role);
  const proposals = useStudio((s) => s.proposals);
  const includeSample = useStudio((s) => s.includeSample);
  const rows = useRows();
  const start = useStartProposal();
  const opps = OPPORTUNITIES.filter((o) => o.stage === "Proposal");
  const counts = Object.fromEntries(BUCKETS.map((b) => [b, rows.filter((r) => pipelineBucket(r.status) === b).length]));
  const actionable = actionableFor(proposals, role);

  return (
    <div className="space-y-5">
      <PageHeader
        kicker={ROLE_LABEL[role]}
        title="Home"
        description="Start from a CRM opportunity or a customer request. Customer data comes from the CRM, prices from the governed price book, and the layout from the locked template."
      />

      {actionable.length > 0 ? (
        <Card className="border-warn/40">
          <CardBody className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[14px]">
              <Inbox className="size-4 text-warn" />
              <span>
                <strong>{actionable.length}</strong> proposal{actionable.length > 1 ? "s" : ""} waiting for your approval as {ROLE_LABEL[role]}.
              </span>
            </div>
            <Button asChild size="sm">
              <Link href="/approvals">Open approvals</Link>
            </Button>
          </CardBody>
        </Card>
      ) : null}

      <section aria-label="Pipeline" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {BUCKETS.map((b) => (
          <Card key={b} className="px-4 py-3">
            <div className="text-[13px] text-ink-3">{b}</div>
            <div className="tabular text-[24px] font-semibold" data-testid={`pipeline-${b}`}>
              {counts[b]}
            </div>
          </Card>
        ))}
      </section>
      {includeSample ? <p className="-mt-3 text-[12px] text-ink-3">Counts include labelled sample history. Toggle sample data on the Analytics page.</p> : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>My opportunities at Proposal stage</CardTitle>
              <CardDescription>From the CRM. Starting a proposal starts the stopwatch.</CardDescription>
            </div>
            <Badge tone="accent">CRM</Badge>
          </CardHeader>
          <ul className="divide-y divide-line">
            {opps.map((o) => {
              const acc = account(o.accountId)!;
              const existing = proposals.find((p) => p.opportunityId === o.id && p.origin !== "showcase");
              return (
                <li key={o.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{o.name}</span>
                      <Badge tone="neutral">{TYPE_LABEL[o.type]}</Badge>
                    </div>
                    <div className="text-[13px] text-ink-3">
                      {acc.legalName} · {o.id} · {acc.status}
                      {acc.customerSinceYear ? ` since ${acc.customerSinceYear}` : ""} · expected close in {o.expectedCloseInDays} days
                    </div>
                  </div>
                  {existing ? (
                    <Link href={`/proposals/${existing.id}`} className="flex items-center gap-1.5 text-[13px] text-primary hover:underline">
                      {existing.ref} <StatusBadge status={existing.status} />
                    </Link>
                  ) : null}
                  <Button onClick={() => start(o.id)} data-testid={`start-${o.id}`}>
                    <Play /> Start proposal
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Start from a customer request</CardTitle>
              <CardDescription>Paste an email in English or Arabic. Assisted intake proposes the configuration. Rules set the prices.</CardDescription>
            </div>
          </CardHeader>
          <CardBody className="space-y-3">
            <div className="flex items-start gap-2 rounded-[4px] bg-surface-2 p-3 text-[13px] text-ink-2">
              <Mail className="mt-0.5 size-4 shrink-0 text-ink-3" />
              <span>&quot;We would like to connect our Seef head office and our five clinics on one secure network...&quot;</span>
            </div>
            <Button asChild variant="secondary" className="w-full" data-testid="open-intake">
              <Link href="/intake">
                Open assisted intake <ArrowRight />
              </Link>
            </Button>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recent proposals</CardTitle>
            <CardDescription>Live session proposals are highlighted. Sample history is labelled.</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/proposals">
              All proposals <ArrowRight />
            </Link>
          </Button>
        </CardHeader>
        <ProposalTable rows={rows.slice(0, 8)} testId="recent-proposals" />
      </Card>
    </div>
  );
}
