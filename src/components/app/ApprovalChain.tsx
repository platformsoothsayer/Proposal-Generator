"use client";
import { Check, Clock, CornerDownRight, X, MessageSquareWarning, ArrowRightLeft } from "lucide-react";
import { APPROVER_LABEL } from "@/lib/engine/approvals";
import type { ApprovalRecord } from "@/lib/engine/types";
import { cn } from "@/components/ui/cn";

export function approvalStartedAt(records: ApprovalRecord[], i: number): number {
  const prev = records.slice(0, i).reverse().find((r) => r.actedAt);
  return Date.parse(prev?.actedAt ?? records[i].requestedAt);
}

export function ApprovalChain({ records, compact }: { records: ApprovalRecord[]; compact?: boolean }) {
  if (records.length === 0) return <span className="text-[13px] text-ink-3">No approval required</span>;
  const current = records.findIndex((r) => r.status === "Pending");
  return (
    <ol className="flex flex-wrap items-center gap-1.5" aria-label="Approval chain" data-testid="approval-chain">
      {records.map((r, i) => {
        const state = r.status === "Approved" ? "ok" : r.status === "CarriedForward" ? "carried" : r.status === "Pending" ? (i === current ? "current" : "waiting") : r.status === "ChangesRequested" ? "changes" : "rejected";
        const Icon = { ok: Check, carried: CornerDownRight, current: Clock, waiting: Clock, changes: MessageSquareWarning, rejected: X }[state];
        const label = { ok: "Approved", carried: "Carried forward", current: "Awaiting", waiting: "Waiting", changes: "Changes requested", rejected: "Rejected" }[state];
        return (
          <li key={r.role} className="flex items-center gap-1.5" data-testid={`chain-${r.role}`} data-state={state}>
            {i > 0 ? <ArrowRightLeft className="size-3 rotate-0 text-line-strong" aria-hidden /> : null}
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-[4px] border px-2 py-1 text-[12px] font-medium",
                state === "ok" && "border-ok/30 bg-ok-soft text-ok",
                state === "carried" && "border-accent/30 bg-accent-soft text-accent",
                state === "current" && "border-warn/40 bg-warn-soft text-warn",
                state === "waiting" && "border-line bg-surface-2 text-ink-3",
                state === "changes" && "border-orange/30 bg-orange-soft text-orange",
                state === "rejected" && "border-bad/30 bg-bad-soft text-bad",
              )}
              title={r.comment ?? undefined}
            >
              <Icon className="size-3.5" aria-hidden />
              {APPROVER_LABEL[r.role]}
              {!compact ? <span className="font-normal">· {label}</span> : <span className="sr-only">{label}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
