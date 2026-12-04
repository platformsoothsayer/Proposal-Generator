"use client";
import Link from "next/link";
import { Lock, Database, AlertTriangle, XOctagon, CheckCircle2, Info } from "lucide-react";
import { toast } from "sonner";
import { STATUS_LABEL, type ProposalStatus } from "@/lib/engine/status";
import { formatAmount } from "@/lib/engine/money";
import type { Outcome } from "@/lib/engine/types";
import { Badge } from "@/components/ui/badge";
import { Tip } from "@/components/ui/overlay";
import { cn } from "@/components/ui/cn";
import { shortDateTime } from "@/lib/dates";

const STATUS_TONE: Record<ProposalStatus, "neutral" | "primary" | "accent" | "ok" | "warn" | "orange" | "bad"> = {
  Draft: "neutral",
  AwaitingApproval: "warn",
  ChangesRequested: "orange",
  Approved: "accent",
  Generated: "primary",
  Sent: "primary",
  Accepted: "ok",
  Lost: "bad",
  Expired: "neutral",
};

export function StatusBadge({ status }: { status: ProposalStatus }) {
  return (
    <Badge tone={STATUS_TONE[status]} data-testid="status-badge">
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function SampleBadge() {
  return <Badge tone="neutral">Sample</Badge>;
}

export function Bhd({ fils, strong, className }: { fils: number; strong?: boolean; className?: string }) {
  return <span className={cn("tabular whitespace-nowrap", strong && "font-semibold", className)}>BHD {formatAmount(fils)}</span>;
}

/** A field sourced from the CRM: shows a CRM badge, a lock and lineage on hover. Not editable. */
export function CrmField({ label, value, source, syncedAt, testId, dir }: { label: string; value: React.ReactNode; source: string; syncedAt: number; testId?: string; dir?: "rtl" | "ltr" }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink-2">
        {label}
        <Tip content={<span>Source: {source}<br />Last sync: {shortDateTime(syncedAt)}<br />Read-only. The CRM is the system of record.</span>}>
          <span className="inline-flex cursor-help items-center gap-0.5 rounded-[3px] border border-accent/30 bg-accent-soft px-1 text-[11px] font-semibold text-accent" tabIndex={0} aria-label={`CRM field, source ${source}`}>
            <Database className="size-3" />
            CRM
          </span>
        </Tip>
      </div>
      <div className="flex min-h-9 items-center gap-2 rounded-[4px] border border-line bg-surface-2 px-2.5 py-1.5 text-[14px] text-ink" data-testid={testId} dir={dir}>
        <Lock className="size-3.5 shrink-0 text-ink-3" aria-hidden />
        <span className="min-w-0 flex-1">{value || <span className="text-ink-3">Not in CRM</span>}</span>
      </div>
    </div>
  );
}

export function requestCrmCorrection() {
  toast.info("Corrections happen in the CRM", { description: "The CRM is the system of record for customer data. Raise the correction there, then use Refresh from CRM to pull the updated record." });
}

const OUTCOME_STYLE: Record<Outcome, { tone: string; Icon: typeof CheckCircle2; label: string }> = {
  pass: { tone: "border-ok/30 bg-ok-soft text-ok", Icon: CheckCircle2, label: "Pass" },
  warn: { tone: "border-warn/30 bg-warn-soft text-warn", Icon: AlertTriangle, label: "Warn" },
  block: { tone: "border-bad/30 bg-bad-soft text-bad", Icon: XOctagon, label: "Block" },
};

export function OutcomeIcon({ status, className }: { status: Outcome; className?: string }) {
  const { Icon, label } = OUTCOME_STYLE[status];
  return <Icon className={cn("size-4 shrink-0", status === "pass" ? "text-ok" : status === "warn" ? "text-warn" : "text-bad", className)} aria-label={label} />;
}

export function RuleMessage({ ruleId, status, message, testId }: { ruleId: string; status: Outcome; message: string; testId?: string }) {
  const s = OUTCOME_STYLE[status];
  return (
    <div role={status === "block" ? "alert" : "status"} className={cn("flex items-start gap-2 rounded-[4px] border px-2.5 py-1.5 text-[13px]", s.tone)} data-testid={testId ?? `rule-${ruleId}`} data-status={status}>
      <s.Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <span className="font-semibold">
          {ruleId} {s.label}.
        </span>{" "}
        {message}
      </span>
    </div>
  );
}

export function InfoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-2 rounded-[4px] border border-primary/15 bg-primary-soft px-3 py-2 text-[13px] text-primary", className)}>
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function ProposedDefinition({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed text-ink-2">
      <Badge tone="warn">Proposed definition, to be confirmed with Kalaam</Badge>
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[6px] border border-dashed border-line-strong bg-surface px-6 py-10 text-center">
      <div className="text-[15px] font-semibold">{title}</div>
      {children ? <div className="max-w-md text-[14px] text-ink-3">{children}</div> : null}
      {action}
    </div>
  );
}

export function TextLink({ href, children, testId }: { href: string; children: React.ReactNode; testId?: string }) {
  return (
    <Link href={href} className="font-medium text-primary underline-offset-4 hover:underline" data-testid={testId}>
      {children}
    </Link>
  );
}
