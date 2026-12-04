"use client";
import { CheckCircle2, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import type { Role } from "@/lib/engine/types";
import { ROLE_LABEL } from "@/lib/model";
import { DEPARTMENTS, useStudio, type ReadinessStatus } from "@/lib/store";
import { shortDateTime } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Progress } from "@/components/ui/misc";
import { DefinitionPopover } from "@/components/app/Definition";

/** Roles that may record sign-off for a department. Departments without a role in the demo are recorded by Sales Operations as UAT coordinator. */
function signers(deptId: string, signoffRole: Role): Role[] {
  if (deptId === "sales-leadership") return ["head-enterprise-sales", "cco"];
  return [signoffRole];
}

const TONE: Record<ReadinessStatus, "neutral" | "warn" | "ok"> = { "Not started": "neutral", "In UAT": "warn", "Signed off": "ok" };

export default function ReadinessPage() {
  const role = useStudio((s) => s.role);
  const readiness = useStudio((s) => s.readiness);
  const toggle = useStudio((s) => s.toggleCheck);
  const setStatus = useStudio((s) => s.setReadiness);
  const events = useStudio((s) => s.globalEvents);
  const signed = Object.values(readiness).filter((r) => r.status === "Signed off").length;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Readiness and sign-off"
        description="100% acceptance means all nine concerned departments have signed off their acceptance checklist in user acceptance testing. Each department signs off with its own role."
        actions={<DefinitionPopover k="c4" />}
      />
      <Card>
        <CardBody className="space-y-2">
          <div className="flex items-center justify-between text-[14px]">
            <span className="font-semibold" data-testid="signed-count">
              Departments signed off: {signed} of 9
            </span>
            <span className="text-ink-3">Acting as {ROLE_LABEL[role]}</span>
          </div>
          <Progress value={(signed / 9) * 100} label="Departments signed off" />
          {signed === 9 ? (
            <div className="flex items-center gap-2 rounded-[4px] border border-ok/30 bg-ok-soft px-3 py-2 text-[14px] font-semibold text-ok" data-testid="acceptance-reached">
              <PartyPopper className="size-4" /> 100% departmental acceptance reached
            </div>
          ) : null}
        </CardBody>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        {DEPARTMENTS.map((d) => {
          const r = readiness[d.id];
          const allowed = signers(d.id, d.signoffRole);
          const can = allowed.includes(role);
          const complete = r.checked.every(Boolean);
          return (
            <Card key={d.id} data-testid={`dept-${d.id}`}>
              <CardHeader>
                <div>
                  <CardTitle>{d.name}</CardTitle>
                  <CardDescription>{d.who}</CardDescription>
                </div>
                <Badge tone={TONE[r.status]}>{r.status}</Badge>
              </CardHeader>
              <CardBody className="space-y-3">
                <p className="text-[13px] text-ink-2">
                  <strong>Owns:</strong> {d.owns}
                </p>
                <ul className="space-y-1.5">
                  {d.checklist.map((item, i) => (
                    <li key={item}>
                      <label className="flex items-start gap-2 text-[14px]">
                        <input type="checkbox" className="mt-1 size-4 accent-[var(--kt-primary)]" checked={r.checked[i]} disabled={!can || r.status === "Signed off"} onChange={() => toggle(d.id, i)} />
                        <span className={r.checked[i] ? "text-ink" : "text-ink-2"}>{item}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  {r.status === "Signed off" ? (
                    <span className="flex items-center gap-1.5 text-[13px] text-ok">
                      <CheckCircle2 className="size-4" /> Signed off by {r.signedOffRole ? ROLE_LABEL[r.signedOffRole] : ""} {r.signedOffAt ? shortDateTime(r.signedOffAt) : ""}
                    </span>
                  ) : (
                    <>
                      <Button size="sm" disabled={!can || !complete} onClick={() => { setStatus(d.id, "Signed off"); toast.success(`${d.name} signed off`); }} data-testid={`signoff-${d.id}`}>
                        Sign off
                      </Button>
                      {r.status === "Not started" ? (
                        <Button size="sm" variant="secondary" disabled={!can} onClick={() => setStatus(d.id, "In UAT")}>
                          Start UAT
                        </Button>
                      ) : null}
                      <span className="text-[12px] text-ink-3">{can ? (complete ? "Checklist complete." : "Tick every checklist item to sign off.") : `Sign-off by ${allowed.map((x) => ROLE_LABEL[x]).join(" or ")}${d.signoffRole === "sales-operations" && d.id !== "sales-operations" ? " as UAT coordinator" : ""}.`}</span>
                    </>
                  )}
                  {r.status === "Signed off" && can ? (
                    <Button size="sm" variant="ghost" onClick={() => setStatus(d.id, "In UAT")}>
                      Reopen
                    </Button>
                  ) : null}
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Audit log: readiness and admin changes</CardTitle>
        </CardHeader>
        {events.length === 0 ? (
          <CardBody className="text-[14px] text-ink-3">No sign-offs or admin changes yet.</CardBody>
        ) : (
          <table className="w-full text-[13px]">
            <tbody>
              {[...events].reverse().map((e) => (
                <tr key={e.id} className="border-b border-line">
                  <td className="px-4 py-1.5 text-ink-3">{shortDateTime(e.at)}</td>
                  <td className="px-3 py-1.5">{e.role === "system" ? "System" : ROLE_LABEL[e.role]}</td>
                  <td className="px-3 py-1.5 font-medium">{e.action}</td>
                  <td className="px-4 py-1.5 text-ink-2">{e.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
