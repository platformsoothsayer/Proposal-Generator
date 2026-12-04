"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, MessageSquareWarning, X, Clock } from "lucide-react";
import { toast } from "sonner";
import { account as getAccount, opportunity as getOpportunity } from "@/lib/crm/data";
import { APPROVER_LABEL, currentApproval } from "@/lib/engine/approvals";
import { formatBp, formatBp1 } from "@/lib/engine/money";
import { diffSnapshots } from "@/lib/diff";
import { actionableFor, isApprover, useNow } from "@/lib/hooks";
import { MARGIN_ROLES, ROLE_LABEL, type Proposal } from "@/lib/model";
import { useStudio } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Textarea } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { ApprovalChain, approvalStartedAt } from "@/components/app/ApprovalChain";
import { DiffTable } from "@/components/app/DiffTable";
import { Bhd, EmptyState, StatusBadge } from "@/components/app/common";

function elapsedLabel(ms: number) {
  const mins = Math.floor(ms / 60000);
  const h = Math.floor(mins / 60);
  return h ? `${h} h ${mins % 60} min` : `${mins} min`;
}

function ApprovalItem({ p, actionable }: { p: Proposal; actionable: boolean }) {
  const role = useStudio((s) => s.role);
  const act = useStudio((s) => s.act);
  const now = useNow(30000);
  const [comment, setComment] = useState("");
  const latest = p.versions[p.versions.length - 1];
  const prev = p.versions[p.versions.length - 2];
  const acc = getAccount(p.accountId)!;
  const cur = currentApproval(latest.approvals);
  const idx = cur ? latest.approvals.indexOf(cur) : -1;
  const started = idx >= 0 ? approvalStartedAt(latest.approvals, idx) : null;
  const elapsed = started ? now - started : 0;
  const targetMs = p.matrix.targetTurnaroundHours * 3600000;
  const changes = prev ? diffSnapshots(prev.snapshot, latest.snapshot).filter((d) => d.group === "Commercial" || d.group === "Totals") : [];
  const showMargin = MARGIN_ROLES.includes(role);
  const mine = latest.approvals.find((a) => a.role === role);

  function doAct(action: "approve" | "changes" | "reject") {
    if (!isApprover(role)) return;
    try {
      act(p.id, role, action, comment);
      setComment("");
      toast.success(action === "approve" ? "Approved" : action === "changes" ? "Changes requested" : "Rejected", { description: `${p.ref} v${latest.version}` });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Card data-testid={`approval-item-${p.id}`}>
      <CardHeader>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/proposals/${p.id}?tab=approvals`} className="font-mono text-[14px] font-semibold text-primary hover:underline">
              {p.ref}
            </Link>
            <Badge tone="neutral" className="font-mono">v{latest.version}</Badge>
            <StatusBadge status={p.status} />
          </div>
          <div className="mt-0.5 text-[15px] font-semibold">{acc.legalName}</div>
          <div className="text-[13px] text-ink-3">{getOpportunity(p.opportunityId)?.name}</div>
        </div>
        {started ? (
          <div className={elapsed > targetMs ? "text-right text-orange" : "text-right text-ink-2"}>
            <div className="flex items-center justify-end gap-1 text-[13px]">
              <Clock className="size-4" /> {elapsedLabel(elapsed)} elapsed
            </div>
            <div className="text-[12px] text-ink-3">Target {p.matrix.targetTurnaroundHours} business hours</div>
          </div>
        ) : null}
      </CardHeader>
      <CardBody className="space-y-3">
        <ApprovalChain records={latest.approvals} />
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <div className="text-[12px] text-ink-3">TCV excl. VAT</div>
            <Bhd fils={latest.snapshot.totals.tcvExVat} strong />
          </div>
          <div>
            <div className="text-[12px] text-ink-3">Discount</div>
            <div className="font-semibold">{formatBp(latest.snapshot.discountBp)}</div>
          </div>
          <div>
            <div className="text-[12px] text-ink-3">Net MRC excl. VAT</div>
            <Bhd fils={latest.snapshot.totals.netMrc} />
          </div>
          <div>
            <div className="text-[12px] text-ink-3">Gross margin</div>
            {showMargin ? (
              <div className="font-semibold" data-testid="inbox-margin">
                {formatBp1(latest.internal.marginBp)} <Badge tone="solid">Internal</Badge>
              </div>
            ) : (
              <div className="text-[13px] text-ink-3">Not visible to this role</div>
            )}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[13px] font-semibold text-ink-2">Reasons</div>
          <ul className="space-y-1 text-[13px]">
            {latest.approvals.map((a) => (
              <li key={a.role}>
                <strong>{APPROVER_LABEL[a.role]}:</strong> {a.reasons.map((r) => r.text).join(" ")}
                {a.comment ? <span className="text-ink-3"> Comment: &quot;{a.comment}&quot;</span> : null}
              </li>
            ))}
          </ul>
        </div>
        {prev ? (
          <div>
            <div className="mb-1 text-[13px] font-semibold text-ink-2">What changed since v{prev.version}</div>
            <div className="overflow-hidden rounded-[4px] border border-line">
              <DiffTable rows={changes} testId={`changes-${p.id}`} />
            </div>
          </div>
        ) : (
          <div className="text-[13px] text-ink-3">First version. No earlier version to compare.</div>
        )}
        {actionable ? (
          <div className="space-y-2 rounded-[4px] border border-warn/40 bg-warn-soft/40 p-3">
            <Field label={`Comment as ${ROLE_LABEL[role]} (required to request changes or reject)`} htmlFor={`comment-${p.id}`}>
              <Textarea id={`comment-${p.id}`} rows={2} value={comment} onChange={(e) => setComment(e.target.value)} data-testid="approval-comment" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="success" onClick={() => doAct("approve")} data-testid="approve">
                <Check /> Approve
              </Button>
              <Button variant="secondary" disabled={!comment.trim()} onClick={() => doAct("changes")} data-testid="request-changes">
                <MessageSquareWarning /> Request changes
              </Button>
              <Button variant="danger" disabled={!comment.trim()} onClick={() => doAct("reject")} data-testid="reject">
                <X /> Reject
              </Button>
            </div>
          </div>
        ) : mine && mine.status === "Pending" ? (
          <div className="text-[13px] text-ink-3">Your step comes after {cur ? APPROVER_LABEL[cur.role] : "the current approver"}.</div>
        ) : null}
      </CardBody>
    </Card>
  );
}

export default function ApprovalsPage() {
  const role = useStudio((s) => s.role);
  const proposals = useStudio((s) => s.proposals);
  const awaiting = proposals.filter((p) => p.status === "AwaitingApproval");
  const mine = actionableFor(proposals, role);
  const upcoming = awaiting.filter((p) => !mine.includes(p) && isApprover(role) && p.versions.at(-1)!.approvals.some((a) => a.role === role && a.status === "Pending"));
  const changes = proposals.filter((p) => p.status === "ChangesRequested");
  const decided = proposals.filter((p) => p.versions.some((v) => v.approvals.some((a) => a.role === role && a.actedAt && a.status !== "CarriedForward")));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Approvals"
        kicker={ROLE_LABEL[role]}
        description="Exceptions route to the right approver automatically. Approvals run in order: Service Delivery, Head of Enterprise Sales, Chief Commercial Officer, Commercial Finance. Switch role in the top bar to act as an approver."
      />
      {isApprover(role) ? (
        <>
          <h2 className="text-[16px] font-semibold">Waiting for you ({mine.length})</h2>
          {mine.length === 0 ? <EmptyState title="Nothing waiting for you">Proposals appear here when your step in the approval chain is current.</EmptyState> : mine.map((p) => <ApprovalItem key={p.id} p={p} actionable />)}
          {upcoming.length ? (
            <>
              <h2 className="pt-2 text-[16px] font-semibold">Coming to you next ({upcoming.length})</h2>
              {upcoming.map((p) => (
                <ApprovalItem key={p.id} p={p} actionable={false} />
              ))}
            </>
          ) : null}
        </>
      ) : (
        <>
          <h2 className="text-[16px] font-semibold">Awaiting approval ({awaiting.length})</h2>
          {awaiting.length === 0 ? <EmptyState title="No proposals awaiting approval">Submitted proposals that need an approval appear here with their approval chain.</EmptyState> : awaiting.map((p) => <ApprovalItem key={p.id} p={p} actionable={false} />)}
        </>
      )}
      {changes.length ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Changes requested ({changes.length})</CardTitle>
              <CardDescription>The account manager revises, which creates a new minor version. Unchanged approvals carry forward on resubmission.</CardDescription>
            </div>
          </CardHeader>
          <ul className="divide-y divide-line">
            {changes.map((p) => {
              const v = p.versions.at(-1)!;
              const req = v.approvals.find((a) => a.status === "ChangesRequested" || a.status === "Rejected");
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="flex-1">
                    <span className="font-mono font-medium">{p.ref}</span> v{v.version} · {getAccount(p.accountId)?.legalName}
                    {req ? (
                      <div className="text-[13px] text-orange">
                        {APPROVER_LABEL[req.role]}: &quot;{req.comment}&quot;
                      </div>
                    ) : null}
                  </div>
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/proposals/${p.id}/edit?step=4`} data-testid={`open-revise-${p.id}`}>
                      Open to revise
                    </Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}
      {decided.length && isApprover(role) ? (
        <Card>
          <CardHeader>
            <CardTitle>Decided by you</CardTitle>
          </CardHeader>
          <ul className="divide-y divide-line text-[14px]">
            {decided.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-2">
                <Link href={`/proposals/${p.id}?tab=approvals`} className="font-mono text-primary hover:underline">
                  {p.ref}
                </Link>
                <span className="flex-1">{getAccount(p.accountId)?.legalName}</span>
                <ApprovalChain records={p.versions.at(-1)!.approvals} compact />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
