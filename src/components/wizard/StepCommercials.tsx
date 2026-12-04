"use client";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { formatAmount, formatBp, formatBp1 } from "@/lib/engine/money";
import { minimumTermFor } from "@/lib/engine/rules";
import { PRICEBOOK } from "@/lib/data";
import { addDays, longDate, todayIso } from "@/lib/dates";
import { MARGIN_ROLES } from "@/lib/model";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/form";
import { Kv, Segmented } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { RuleMessage, InfoNote } from "@/components/app/common";
import { useWizard, fieldId } from "./context";
import { StepFooter } from "./Shell";

const SCALE_MAX = 2500;

function DiscountScale({ value }: { value: number }) {
  const { p } = useWizard();
  const bands = [...p.matrix.discountBands].sort((a, b) => a.maxBp - b.maxBp);
  const colors = ["bg-ok", "bg-warn", "bg-orange"];
  let prev = 0;
  const segs = bands.map((b, i) => {
    const seg = { from: prev, to: b.maxBp, label: i === 0 ? "No approval" : b.roles.includes("cco") ? "CCO and Finance" : "Head of Enterprise Sales", color: colors[i] ?? "bg-orange" };
    prev = b.maxBp;
    return seg;
  });
  segs.push({ from: prev, to: SCALE_MAX, label: "Non-standard", color: "bg-bad" });
  return (
    <div className="pt-2" aria-hidden>
      <div className="relative flex h-3 overflow-hidden rounded-full">
        {segs.map((s) => (
          <div key={s.label} className={s.color} style={{ width: `${((s.to - s.from) / SCALE_MAX) * 100}%` }} />
        ))}
        <div className="absolute top-[-3px] h-[18px] w-[3px] rounded bg-ink" style={{ left: `calc(${(Math.min(value, SCALE_MAX) / SCALE_MAX) * 100}% - 1px)` }} />
      </div>
      <div className="relative mt-1 h-9 text-[12px] text-ink-2">
        {segs.map((s) => (
          <div key={s.label} className="absolute leading-tight" style={{ left: `${(s.from / SCALE_MAX) * 100}%`, width: `${((s.to - s.from) / SCALE_MAX) * 100}%` }}>
            <div className="font-medium">
              {formatBp1(s.from)} to {s.to === SCALE_MAX ? "" : formatBp1(s.to)}
            </div>
            <div className="truncate text-ink-3">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Waterfall() {
  const { ev } = useWizard();
  const t = ev.priced.totals;
  const steps = [
    { name: "List", delta: t.listMrc, total: true },
    { name: "Term adj.", delta: t.termAdjustment },
    { name: "Premium SLA", delta: t.slaTotal },
    { name: "Bundle", delta: t.bundle },
    { name: "Discount", delta: -t.discount },
    { name: "Net MRC", delta: t.netMrc, total: true },
    { name: "VAT", delta: t.mrcVat },
    { name: "Incl. VAT", delta: t.mrcInclVat, total: true },
  ];
  let running = 0;
  const data = steps.map((s) => {
    let base: number;
    let value: number;
    if (s.total) {
      base = 0;
      value = s.delta;
      running = s.delta;
    } else {
      base = s.delta < 0 ? running + s.delta : running;
      value = Math.abs(s.delta);
      running += s.delta;
    }
    return { name: s.name, base: base / 1000, value: value / 1000, kind: s.total ? "total" : s.delta < 0 ? "down" : "up", label: (s.delta < 0 ? "-" : "") + formatAmount(Math.abs(s.delta)) };
  });
  const fill = { total: "var(--kt-primary)", up: "var(--kt-accent)", down: "var(--kt-orange)" } as const;
  return (
    <div className="h-64" role="img" aria-label={`Price waterfall: ${data.map((d) => `${d.name} ${d.label}`).join(", ")}`} data-testid="waterfall">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--kt-border)" />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--kt-ink-3)" }} interval={0} />
          <YAxis tick={{ fontSize: 12, fill: "var(--kt-ink-3)" }} width={56} tickFormatter={(v: number) => v.toLocaleString("en-US")} />
          <Tooltip formatter={(_v, _n, item) => [`BHD ${(item.payload as { label: string }).label}`, (item.payload as { name: string }).name]} cursor={{ fill: "var(--kt-surface-3)" }} />
          <Bar dataKey="base" stackId="w" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="value" stackId="w" isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.name} fill={fill[d.kind as keyof typeof fill]} />
            ))}
            <LabelList dataKey="label" position="top" style={{ fontSize: 11, fill: "var(--kt-ink-2)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StepCommercials() {
  const { input, update, editable, ev, role, p } = useWizard();
  const t = ev.priced.totals;
  const minTerm = minimumTermFor(input, PRICEBOOK);
  const hasNewDia = input.sites.some((s) => s.dia?.lineType === "New");
  const r12 = ev.rules.find((r) => r.ruleId === "R12");
  const r13 = ev.rules.find((r) => r.ruleId === "R13");
  const setDiscount = (bp: number) => {
    const clean = Math.max(0, Math.min(SCALE_MAX, Math.round(bp / 50) * 50));
    if (clean !== input.discountBp) update({ ...input, discountBp: clean }, { field: "Discount", from: formatBp(input.discountBp), to: formatBp(clean) });
  };
  const showMargin = MARGIN_ROLES.includes(role);
  const margin = ev.priced.internal.marginBp;
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Term</CardTitle>
            <CardDescription>One co-terminous term for all lines. Term pricing is price book logic, not a discount, and needs no approval.</CardDescription>
          </div>
        </CardHeader>
        <CardBody className="space-y-2" id={fieldId("term")}>
          <Segmented
            label="Contract term"
            value={input.term}
            disabled={!editable}
            testId="term"
            onChange={(v) => update({ ...input, term: v, waiverRequested: v === 24 ? input.waiverRequested : false }, { field: "Term", from: `${input.term} months`, to: `${v} months` })}
            options={[12, 24, 36].map((m) => ({ value: m as 12 | 24 | 36, label: `${m} months` }))}
          />
          <div className="text-[13px] text-ink-3">Core lines priced at x1.00 for 12 months, x0.95 for 24 months, x0.90 for 36 months. Minimum term for this configuration: {minTerm || 12} months.</div>
          {r12 && r12.status !== "pass" ? <RuleMessage ruleId="R12" status={r12.status} message={r12.findings[0].message} /> : null}
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Commercial discount</CardTitle>
            <CardDescription>One proposal-level discount on recurring charges in 0.5% steps. Off-net last mile is pass-through and is never discounted.</CardDescription>
          </div>
          <Badge tone="neutral">Matrix {p.matrix.version}</Badge>
        </CardHeader>
        <CardBody className="space-y-2" id={fieldId("discount")}>
          <div className="flex items-center gap-3">
            <input type="range" min={0} max={SCALE_MAX} step={50} value={input.discountBp} disabled={!editable} onChange={(e) => setDiscount(Number(e.target.value))} className="flex-1 accent-[var(--kt-primary)]" aria-label="Discount percent" data-testid="discount-slider" />
            <div className="flex items-center gap-1">
              <Input
                type="number"
                min={0}
                max={25}
                step={0.5}
                className="w-20 text-right"
                value={input.discountBp / 100}
                disabled={!editable}
                aria-label="Discount percent value"
                data-testid="discount-input"
                onChange={(e) => setDiscount(Math.round(Number(e.target.value) * 100))}
              />
              <span className="text-[14px]">%</span>
            </div>
          </div>
          <DiscountScale value={input.discountBp} />
          <div className="text-[13px] text-ink-3">
            Discount base BHD {formatAmount(t.discountBase)}
            {t.offnetMrc ? ` (excludes off-net BHD ${formatAmount(t.offnetMrc)})` : ""}. Commercial discount BHD {formatAmount(t.discount)}.
          </div>
          {r13 && r13.status !== "pass" ? <RuleMessage ruleId="R13" status="block" message={r13.findings[0].message} testId="non-standard-block" /> : null}
        </CardBody>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Installation waiver</CardTitle>
              <CardDescription>KT-DIA-INS on new circuits only.</CardDescription>
            </div>
          </CardHeader>
          <CardBody className="space-y-2" id={fieldId("waiver")}>
            {!hasNewDia ? (
              <p className="text-[14px] text-ink-3">No new circuits, so no installation charge applies.</p>
            ) : input.term === 36 ? (
              <p className="text-[14px] text-ok">Waived automatically on a 36 month term.</p>
            ) : input.term === 24 ? (
              <label className="flex items-center justify-between gap-3 text-[14px]">
                <span>Request waiver (needs Head of Enterprise Sales approval)</span>
                <Switch checked={input.waiverRequested} disabled={!editable} data-testid="waiver-toggle" aria-label="Request installation waiver" onCheckedChange={(v) => update({ ...input, waiverRequested: v }, { field: "Installation waiver", from: input.waiverRequested ? "Requested" : "Not requested", to: v ? "Requested" : "Not requested" })} />
              </label>
            ) : (
              <p className="text-[14px] text-ink-3">Not available on a 12 month term.</p>
            )}
            <p className="text-[12px] text-ink-3">Off-net setup, SD-WAN onboarding, SIP setup and porting are never waived.</p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Standard terms</CardTitle>
              <CardDescription>Read-only, from the clause library.</CardDescription>
            </div>
          </CardHeader>
          <CardBody id={fieldId("validity")}>
            <Kv k="Validity" v={`30 days, until ${longDate(addDays(todayIso(), 30))}`} />
            <Kv k="Billing" v="Monthly in advance" />
            <Kv k="Payment" v="Within 30 days of invoice" />
            <Kv k="VAT" v="10%, shown separately" />
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Price waterfall (monthly)</CardTitle>
            <CardDescription>From list price to the VAT-inclusive monthly charge. Values in BHD.</CardDescription>
          </div>
        </CardHeader>
        <CardBody>
          <Waterfall />
        </CardBody>
      </Card>

      {showMargin ? (
        <Card className="border-primary/30" data-testid="margin-panel">
          <CardHeader>
            <div>
              <CardTitle>Margin</CardTitle>
              <CardDescription>Visible to Sales Leadership, Commercial Finance and Sales Operations only. Never printed.</CardDescription>
            </div>
            <Badge tone="solid">Internal</Badge>
          </CardHeader>
          <CardBody className="grid gap-x-6 sm:grid-cols-3">
            <Kv k="Monthly cost" v={`BHD ${formatAmount(ev.priced.internal.monthlyCostFils)}`} />
            <Kv k="Gross margin" v={<span data-testid="margin-value" className={margin < p.matrix.minMarginBp ? "font-semibold text-bad" : "font-semibold"}>{formatBp1(margin)}</span>} />
            <Kv k="Finance floor" v={formatBp1(p.matrix.minMarginBp)} />
          </CardBody>
        </Card>
      ) : (
        <InfoNote>Margin is internal and visible only to Sales Leadership, Commercial Finance and Sales Operations roles.</InfoNote>
      )}
      <StepFooter />
    </div>
  );
}
