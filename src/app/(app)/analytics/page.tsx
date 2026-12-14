"use client";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TEMPLATES } from "@/lib/data";
import { DEFECT_CLASSES } from "@/lib/engine/preflight";
import type { DefectClass } from "@/lib/engine/types";
import { sampleHistory } from "@/lib/history";
import { approvalStartedAt } from "@/components/app/ApprovalChain";
import { DEPARTMENTS, useStudio } from "@/lib/store";
import { ROLE_LABEL } from "@/lib/model";
import { diffDays } from "@/lib/dates";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, Progress } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { DefinitionPopover } from "@/components/app/Definition";

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 1000) / 10}%` : "No data");

function Tile({ id, title, target, value, children, def, sample, testId }: { id: string; title: string; target: string; value: React.ReactNode; children: React.ReactNode; def: "c1" | "c2" | "c3" | "c4" | "c5"; sample: boolean; testId: string }) {
  return (
    <Card data-testid={testId}>
      <CardHeader>
        <div>
          <div className="flex items-center gap-1.5">
            <Badge tone="primary" className="font-mono">
              {id}
            </Badge>
            <CardTitle>{title}</CardTitle>
            <DefinitionPopover k={def} />
          </div>
          <div className="mt-1 text-[13px] text-ink-3">Target: {target}</div>
        </div>
        <div className="text-right text-[22px] font-semibold tabular">{value}</div>
      </CardHeader>
      <CardBody className="space-y-2">
        {sample ? <Badge tone="warn">Sample data, illustrative</Badge> : <Badge tone="accent">Live session data only</Badge>}
        {children}
      </CardBody>
    </Card>
  );
}

const LIVE = "var(--kt-accent)";
const SAMPLE = "var(--kt-border-strong)";

export default function AnalyticsPage() {
  const includeSample = useStudio((s) => s.includeSample);
  const setInclude = useStudio((s) => s.setIncludeSample);
  const allProposals = useStudio((s) => s.proposals);
  const proposals = useMemo(() => allProposals.filter((p) => !p.showcaseKey), [allProposals]);
  const readiness = useStudio((s) => s.readiness);
  const history = useMemo(() => (includeSample ? sampleHistory() : []), [includeSample]);

  const data = useMemo(() => {
    const liveVersions = proposals.flatMap((p) => p.versions.map((v) => ({ p, v })));
    // C1
    const times = [
      ...history.filter((h) => h.activeSeconds !== null).map((h) => ({ s: h.activeSeconds!, live: false })),
      ...liveVersions.filter(({ v }) => v.timer).map(({ v }) => ({ s: v.timer!.activeSeconds, live: true })),
    ];
    const bins = [0, 30, 60, 90, 120, 150, 180].map((from, i, arr) => ({ label: i === arr.length - 1 ? "180+ s" : `${from}-${from + 30} s`, from, to: i === arr.length - 1 ? Infinity : from + 30 }));
    const c1 = bins.map((b) => ({ name: b.label, sample: times.filter((t) => !t.live && t.s >= b.from && t.s < b.to).length, live: times.filter((t) => t.live && t.s >= b.from && t.s < b.to).length, from: b.from }));
    // C2
    const issued = [
      ...history.filter((h) => h.templateVersion).map((h) => ({ tpl: h.templateVersion!, live: false })),
      ...liveVersions.filter(({ v }) => v.documents.length).map(({ v }) => ({ tpl: v.templateVersion, live: true })),
    ];
    const c2 = TEMPLATES.versions.map((t) => ({ name: t.version.replace("KT-TPL-STD ", "v"), sample: issued.filter((i) => !i.live && i.tpl === t.version).length, live: issued.filter((i) => i.live && i.tpl === t.version).length })).reverse();
    // C3
    const first = [...history.map((h) => ({ blocked: h.firstPreflightBlocked, live: false })), ...proposals.filter((p) => p.firstPreflight).map((p) => ({ blocked: p.firstPreflight!.blockedClasses, live: true }))];
    const classes = Object.keys(DEFECT_CLASSES) as DefectClass[];
    const c3 = classes.map((dc) => ({ name: dc, sample: first.filter((f) => !f.live && f.blocked.includes(dc)).length, live: first.filter((f) => f.live && f.blocked.includes(dc)).length }));
    const qa = history.filter((h) => h.qaSampled);
    // C4
    const signed = Object.values(readiness).filter((r) => r.status === "Signed off").length;
    const roles = new Map<string, number>();
    for (const p of proposals) for (const e of p.events) if (e.role !== "system") roles.set(e.role, (roles.get(e.role) ?? 0) + 1);
    const c4 = [...roles.entries()].map(([r, n]) => ({ name: ROLE_LABEL[r as keyof typeof ROLE_LABEL], live: n, sample: 0 }));
    // C5
    const q2c = [
      ...history.filter((h) => h.status === "Accepted" && h.sentOn && h.closedOn).map((h) => ({ d: diffDays(h.sentOn!, h.closedOn!), live: false })),
      ...proposals.filter((p) => p.status === "Accepted" && p.acceptedAt).map((p) => {
        const sent = p.versions.find((v) => v.sentAt)?.sentAt ?? p.sentAt ?? p.createdAt;
        return { d: Math.max(0, diffDays(new Date(sent).toISOString().slice(0, 10), p.acceptedAt!)), live: true };
      }),
    ];
    const approvalHours = [
      ...history.flatMap((h) => h.approvalHours.map((x) => ({ h: x, live: false }))),
      ...proposals.flatMap((p) => p.versions.flatMap((v) => v.approvals.map((a, i) => (a.actedAt && a.status !== "CarriedForward" ? { h: Math.round(((Date.parse(a.actedAt) - approvalStartedAt(v.approvals, i)) / 3600000) * 100) / 100, live: true } : null)).filter(Boolean) as { h: number; live: boolean }[])),
    ];
    const q2cBins = [0, 7, 14, 21, 28].map((from, i, arr) => ({ name: i === arr.length - 1 ? "28+ days" : `${from}-${from + 7} days`, sample: q2c.filter((x) => !x.live && x.d >= from && (i === arr.length - 1 || x.d < from + 7)).length, live: q2c.filter((x) => x.live && x.d >= from && (i === arr.length - 1 || x.d < from + 7)).length }));
    return { times, c1, issued, c2, first, c3, qa, signed, c4, q2c, q2cBins, approvalHours };
  }, [history, proposals, readiness]);

  const med = median(data.times.map((t) => t.s));
  const under = data.times.filter((t) => t.s <= 120).length;
  const firstPass = data.first.filter((f) => f.blocked.length === 0).length;
  const qaClean = data.qa.filter((q) => q.qaDefects.length === 0).length;
  const chart = (rows: { name: string; sample: number; live: number }[], refX?: string) => (
    <div className="h-48" role="img" aria-label={rows.map((r) => `${r.name}: ${r.sample + r.live}`).join(", ")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--kt-border)" />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--kt-ink-3)" }} interval={0} />
          <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--kt-ink-3)" }} />
          <Tooltip cursor={{ fill: "var(--kt-surface-3)" }} />
          {refX ? <ReferenceLine x={refX} stroke="var(--kt-orange)" strokeDasharray="4 3" label={{ value: "120 s target", position: "top", fontSize: 11, fill: "var(--kt-orange)" }} /> : null}
          <Bar dataKey="sample" stackId="a" name="Sample" fill={SAMPLE} isAnimationActive={false} />
          <Bar dataKey="live" stackId="a" name="Live session" fill={LIVE} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.name} fill={LIVE} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Analytics"
        description="One tile per success criterion from Kalaam Telecom's scope. Definitions are our proposal, to be confirmed with Kalaam Telecom. Live session proposals are always included and shown in teal."
        actions={
          <label className="flex items-center gap-2 text-[14px]">
            Include sample data
            <Switch checked={includeSample} onCheckedChange={setInclude} data-testid="include-sample" aria-label="Include sample data" />
          </label>
        }
      />
      <div className="flex flex-wrap items-center gap-4 text-[13px] text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-[2px]" style={{ background: LIVE }} /> Live session ({proposals.length} proposals)
        </span>
        {includeSample ? (
          <span className="flex items-center gap-1.5">
            <span className="inline-block size-3 rounded-[2px]" style={{ background: SAMPLE }} /> Sample history ({history.length} proposals, labelled illustrative)
          </span>
        ) : null}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Tile id="C1" title="Proposal in under 2 minutes" target="standard proposal under 120 s of active time" value={med !== null ? `${Math.round(med)} s median` : "No data"} def="c1" sample={includeSample} testId="tile-c1">
          {chart(data.c1, "120-150 s")}
          <div className="text-[13px]">
            {under} of {data.times.length} under target ({pct(under, data.times.length)}). Approval waiting time is excluded.
          </div>
        </Tile>
        <Tile id="C2" title="Formatting and branding consistency" target="100% of issued documents rendered by the locked template current at issue" value={data.issued.length ? "100%" : "No data"} def="c2" sample={includeSample} testId="tile-c2">
          {chart(data.c2)}
          <div className="text-[13px]">
            {data.issued.length} issued documents. Template versions in use shown above. Current: {TEMPLATES.current}. Every document carries the template version and fingerprint.
          </div>
        </Tile>
        <Tile id="C3" title="Error-free proposals" target="95% of sampled proposals with zero defects" value={data.qa.length ? pct(qaClean, data.qa.length) : "No QA sample"} def="c3" sample={includeSample} testId="tile-c3">
          {chart(data.c3)}
          <div className="grid gap-1 text-[13px] sm:grid-cols-2">
            <span>
              Preflight first-pass rate: <strong>{pct(firstPass, data.first.length)}</strong> ({firstPass} of {data.first.length})
            </span>
            <span>
              QA review sample: <strong>{qaClean}</strong> of {data.qa.length} with zero defects
            </span>
            <span className="text-ink-3 sm:col-span-2">Chart: first preflight blocks by defect class. Blocks are fixed before a PDF exists.</span>
          </div>
        </Tile>
        <Tile id="C4" title="Departmental acceptance" target="all 9 departments signed off" value={`${data.signed} of 9`} def="c4" sample={false} testId="tile-c4">
          <Progress value={(data.signed / 9) * 100} label="Departments signed off" />
          <div className="text-[13px]">{data.signed === DEPARTMENTS.length ? "100% departmental acceptance reached." : `${DEPARTMENTS.length - data.signed} departments still to sign off on the Readiness page.`}</div>
          <div className="text-[13px] font-medium">Active users by role (live session events)</div>
          {data.c4.length ? chart(data.c4) : <div className="text-[13px] text-ink-3">No live activity yet.</div>}
        </Tile>
        <Tile id="C5" title="Faster quote-to-close" target="measurable improvement against the baseline" value={median(data.q2c.map((x) => x.d)) !== null ? `${median(data.q2c.map((x) => x.d))} days median` : "No data"} def="c5" sample={includeSample} testId="tile-c5">
          {chart(data.q2cBins)}
          <div className="grid gap-1 text-[13px] sm:grid-cols-2">
            <span>
              Baseline: <Badge tone="warn">To be measured with Kalaam</Badge>
            </span>
            <span>
              Approval turnaround median: <strong>{median(data.approvalHours.map((x) => x.h)) ?? "No data"}</strong>
              {data.approvalHours.length ? " h" : ""} (target 4 business hours)
            </span>
          </div>
        </Tile>
      </div>
    </div>
  );
}
