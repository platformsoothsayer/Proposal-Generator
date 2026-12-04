"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Check, Compass, Lock } from "lucide-react";
import { account as getAccount } from "@/lib/crm/data";
import { nextVersion } from "@/lib/engine/versioning";
import { useStudio } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { StatusBadge } from "@/components/app/common";
import { useWizard } from "./context";
import { LiveQuote } from "./LiveQuote";
import { startWizardTour } from "./tour";

export const STEPS = ["Customer", "Sites", "Services", "Commercials", "Content", "Review", "Generate"] as const;

function Stepper() {
  const { step, goTo, ev } = useWizard();
  const blocksByStep = new Map<number, number>();
  for (const c of ev.preflight.checks) if (c.status === "block" && !c.resolvedByApproval) blocksByStep.set(c.step, (blocksByStep.get(c.step) ?? 0) + 1);
  return (
    <nav aria-label="Wizard steps" className="sticky top-[72px]" id="tour-stepper">
      <ol className="space-y-0.5">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const active = n === step;
          const blocks = blocksByStep.get(n) ?? 0;
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => goTo(n)}
                aria-current={active ? "step" : undefined}
                data-testid={`step-${n}`}
                className={cn("flex w-full items-center gap-2.5 rounded-[4px] px-2 py-2 text-left text-[14px] transition-colors duration-150", active ? "bg-primary-soft font-semibold text-primary" : "text-ink-2 hover:bg-surface-3")}
              >
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-[12px]", active ? "border-primary bg-primary text-white" : n < step ? "border-ok bg-ok-soft text-ok" : "border-line-strong bg-surface")}>
                  {n < step ? <Check className="size-3.5" /> : n}
                </span>
                <span className="flex-1">{label}</span>
                {blocks > 0 && n < 6 ? <span className="rounded-full bg-bad-soft px-1.5 text-[11px] font-semibold text-bad">{blocks}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function SealedBanner() {
  const { p, role } = useWizard();
  const revise = useStudio((s) => s.revise);
  const latest = p.versions[p.versions.length - 1];
  if (p.status === "Draft" && role === "account-manager") return null;
  const next = nextVersion(p.versions.map((v) => ({ version: v.version, sent: v.sent })));
  const canRevise = role === "account-manager" && ["ChangesRequested", "Approved", "Generated", "Sent", "Expired"].includes(p.status);
  const reason =
    role !== "account-manager" && p.status === "Draft"
      ? "You are viewing as an approver role. Only the Account Manager edits the configuration."
      : p.status === "AwaitingApproval"
        ? `v${latest?.version} is awaiting approval and is read-only.`
        : p.status === "Sent"
          ? `v${latest?.version} has been sent and is immutable. Editing creates v${next}.`
          : p.status === "Accepted" || p.status === "Lost"
            ? "This proposal is closed."
            : `v${latest?.version} is sealed. Editing creates v${next}.`;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-[6px] border border-warn/30 bg-warn-soft px-3 py-2 text-[14px] text-warn" data-testid="sealed-banner">
      <Lock className="size-4" />
      <span className="flex-1">{reason}</span>
      {canRevise ? (
        <Button size="sm" variant="secondary" onClick={() => revise(p.id)} data-testid="revise">
          {p.status === "ChangesRequested" ? `Revise as v${next}` : `Edit as v${next}`}
        </Button>
      ) : null}
    </div>
  );
}

export function WizardShell({ children }: { children: React.ReactNode }) {
  const { p, step } = useWizard();
  const params = useSearchParams();
  const acc = getAccount(p.accountId)!;
  const latest = p.versions[p.versions.length - 1];
  const versionLabel = p.status === "Draft" ? `v${nextVersion(p.versions.map((v) => ({ version: v.version, sent: v.sent })))} draft` : `v${latest?.version}`;
  const setActive = useStudio((s) => s.setActive);
  useEffect(() => {
    if (!p.timer.stoppedAt) setActive(p.id);
  }, [p.id, p.timer.stoppedAt, setActive]);
  useEffect(() => {
    if (params.get("tour") === "1") {
      const t = setTimeout(() => startWizardTour(), 400);
      return () => clearTimeout(t);
    }
  }, [params]);
  useEffect(() => {
    const focus = params.get("focus");
    if (!focus) return;
    const site = params.get("site");
    const id = site ? `f-${site}-${focus}` : `f-${focus}`;
    const el = document.getElementById(id) ?? document.getElementById(`f-${focus}`);
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      const target = el.matches("input,select,textarea,button") ? el : el.querySelector<HTMLElement>("input,select,textarea,button");
      target?.focus({ preventScroll: true });
      el.classList.add("ring-2", "ring-orange", "rounded-[4px]");
      const t = setTimeout(() => el.classList.remove("ring-2", "ring-orange", "rounded-[4px]"), 2400);
      return () => clearTimeout(t);
    }
  }, [params, step]);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
            <Link href={`/proposals/${p.id}`} className="font-mono font-medium text-primary hover:underline" data-testid="proposal-ref">
              {p.ref}
            </Link>
            <span className="font-mono" data-testid="version-label">
              {versionLabel}
            </span>
            <StatusBadge status={p.status} />
          </div>
          <h1 className="mt-0.5 truncate text-[20px] font-semibold">{acc.legalName}</h1>
        </div>
        <Button variant="secondary" size="sm" onClick={() => startWizardTour()} data-testid="start-tour">
          <Compass /> Guided tour
        </Button>
      </div>
      <SealedBanner />
      <div className="grid gap-5 lg:grid-cols-[180px_minmax(0,1fr)] xl:grid-cols-[180px_minmax(0,1fr)_280px]">
        <div className="hidden lg:block">
          <Stepper />
        </div>
        <div className="min-w-0" id="tour-step-content">
          {children}
        </div>
        <div className="hidden xl:block">
          <LiveQuote />
        </div>
      </div>
      <div className="mt-5 xl:hidden">
        <LiveQuote />
      </div>
    </div>
  );
}

export function StepFooter({ next, back = true, nextLabel, extra }: { next?: boolean; back?: boolean; nextLabel?: string; extra?: React.ReactNode }) {
  const { step, goTo } = useWizard();
  return (
    <div className="mt-5 flex items-center justify-between border-t border-line pt-4">
      {back && step > 1 ? (
        <Button variant="secondary" onClick={() => goTo(step - 1)} data-testid="back">
          Back
        </Button>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2">
        {extra}
        {next !== false && step < 7 ? (
          <Button onClick={() => goTo(step + 1)} data-testid="next">
            {nextLabel ?? `Next: ${STEPS[step]}`}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
