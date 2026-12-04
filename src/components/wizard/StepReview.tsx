"use client";
import { useEffect } from "react";
import { FileDown, Send, AlertOctagon } from "lucide-react";
import { toast } from "sonner";
import { APPROVER_LABEL } from "@/lib/engine/approvals";
import { DEFECT_CLASSES } from "@/lib/engine/preflight";
import type { DefectClass } from "@/lib/engine/types";
import { useStudio } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OutcomeIcon } from "@/components/app/common";
import { cn } from "@/components/ui/cn";
import { useWizard } from "./context";
import { StepFooter } from "./Shell";

export function StepReview() {
  const { p, ev, editable, goTo, role } = useWizard();
  const submit = useStudio((s) => s.submit);
  const generate = useStudio((s) => s.generate);
  const recordFirst = useStudio((s) => s.recordFirstPreflight);
  useEffect(() => {
    if (editable && !p.firstPreflight) recordFirst(p.id);
  }, [editable, p.firstPreflight, p.id, recordFirst]);
  const { preflight, routing } = ev;
  const classes = Object.keys(DEFECT_CLASSES) as DefectClass[];
  const needsApproval = routing.required.length > 0;
  const latest = p.versions[p.versions.length - 1];

  function onGenerate() {
    try {
      generate(p.id);
      goTo(7, { field: "run" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }
  function onSubmit() {
    try {
      submit(p.id);
      toast.success("Submitted for approval", { description: `Routed to ${routing.required.map((r) => APPROVER_LABEL[r.role]).join(", ")}. The stopwatch pauses while approvers review.` });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    }
  }

  let primary: React.ReactNode = null;
  if (p.status === "Draft" && role === "account-manager") {
    if (routing.nonStandard) {
      primary = (
        <Button variant="danger" disabled>
          <AlertOctagon /> Non-standard deal. Route to Bid Desk.
        </Button>
      );
    } else if (needsApproval) {
      primary = (
        <Button onClick={onSubmit} disabled={!preflight.canSubmit} data-testid="submit-approval">
          <Send /> Submit for approval
        </Button>
      );
    } else {
      primary = (
        <Button onClick={onGenerate} disabled={!preflight.canGenerate} data-testid="generate-pdf">
          <FileDown /> Generate PDF
        </Button>
      );
    }
  } else if ((p.status === "Approved" || p.status === "Generated") && role === "account-manager") {
    primary = (
      <Button onClick={onGenerate} data-testid="generate-pdf">
        <FileDown /> {p.status === "Approved" ? "Generate PDF" : "Open documents"}
      </Button>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Review and preflight</CardTitle>
            <CardDescription>Automated checks across the eight defect classes. A PDF cannot be generated while any blocking check fails.</CardDescription>
          </div>
          <div className="text-right">
            <div className="text-[20px] font-semibold tabular" data-testid="preflight-count">
              {preflight.passing} of {preflight.total}
            </div>
            <div className="text-[12px] text-ink-3">checks passing</div>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          {classes.map((dc) => {
            const checks = preflight.checks.filter((c) => c.defectClass === dc);
            const worst = checks.some((c) => c.status === "block") ? "block" : checks.some((c) => c.status === "warn") ? "warn" : "pass";
            return (
              <section key={dc} aria-label={`${dc} ${DEFECT_CLASSES[dc]}`} data-testid={`class-${dc}`}>
                <h3 className="mb-1.5 flex items-center gap-2 text-[14px] font-semibold">
                  <OutcomeIcon status={worst} />
                  <span className="font-mono">{dc}</span> {DEFECT_CLASSES[dc]}
                  <span className="text-[12px] font-normal text-ink-3">{checks.filter((c) => c.status !== "block").length} of {checks.length}</span>
                </h3>
                <ul className="divide-y divide-line rounded-[4px] border border-line">
                  {checks.map((c) => (
                    <li key={c.id} className={cn("flex items-start gap-2 px-3 py-1.5 text-[13px]", c.status === "block" && "bg-bad-soft/50")} data-testid={`check-${c.id}`} data-status={c.status}>
                      <OutcomeIcon status={c.status} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <span className="font-medium text-ink">{c.title}</span>
                        <span className="ml-1.5 text-ink-3">{c.message}</span>
                        {c.status === "block" && c.resolvedByApproval ? <Badge tone="warn" className="ml-1.5">Cleared by approval</Badge> : null}
                      </div>
                      <Badge tone="neutral">{dc}</Badge>
                      {c.status !== "pass" && c.step < 6 ? (
                        <button type="button" className="text-[13px] font-medium text-primary hover:underline" onClick={() => goTo(c.step, { field: c.field, siteId: c.siteId })} data-testid={`fix-${c.id}`}>
                          Fix
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Approvals</CardTitle>
            <CardDescription>Routed automatically by the approval matrix {p.matrix.version}, in order: Service Delivery, Head of Enterprise Sales, Chief Commercial Officer, Commercial Finance.</CardDescription>
          </div>
        </CardHeader>
        <CardBody>
          {routing.nonStandard ? (
            <p className="text-[14px] font-semibold text-bad">{routing.nonStandardReason}</p>
          ) : routing.required.length === 0 ? (
            <p className="text-[14px] text-ok" data-testid="review-no-approvals">
              No approval required. The account manager can generate the PDF directly.
            </p>
          ) : (
            <ol className="space-y-2" data-testid="review-approvals">
              {routing.required.map((r, i) => {
                const rec = latest?.approvals.find((a) => a.role === r.role && p.status !== "Draft");
                return (
                  <li key={r.role} className="flex items-start gap-3 rounded-[4px] border border-line px-3 py-2">
                    <span className="flex size-6 items-center justify-center rounded-full bg-surface-3 text-[12px] font-semibold">{i + 1}</span>
                    <div className="flex-1">
                      <div className="font-medium">{APPROVER_LABEL[r.role]}</div>
                      <ul className="text-[13px] text-ink-3">
                        {r.reasons.map((x) => (
                          <li key={x.code}>{x.text}</li>
                        ))}
                      </ul>
                    </div>
                    {rec ? <Badge tone={rec.status === "Approved" || rec.status === "CarriedForward" ? "ok" : rec.status === "Pending" ? "warn" : "bad"}>{rec.status === "CarriedForward" ? "Carried forward" : rec.status === "ChangesRequested" ? "Changes requested" : rec.status}</Badge> : <Badge>On submit</Badge>}
                  </li>
                );
              })}
            </ol>
          )}
        </CardBody>
      </Card>
      <StepFooter next={false} extra={primary} />
    </div>
  );
}
