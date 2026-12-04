"use client";
import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Lock, Save, Download, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { CATALOG, CLAUSES, PRICEBOOK, RULES, TEMPLATES } from "@/lib/data";
import { formatAmount, formatBp1 } from "@/lib/engine/money";
import { APPROVER_LABEL } from "@/lib/engine/approvals";
import type { ApprovalMatrix } from "@/lib/engine/reference";
import type { Lang } from "@/lib/engine/types";
import { useStudio } from "@/lib/store";
import { shortDateTime } from "@/lib/dates";
import { ROLE_LABEL } from "@/lib/model";
import { pdfFileName, renderPdf } from "@/lib/pdf-client";
import { sampleSnapshot } from "@/lib/sample-snapshot";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { PageHeader, Segmented } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DocumentPreview } from "@/components/app/DocumentPreview";
import { InfoNote } from "@/components/app/common";

const TABS = [
  ["products", "Products"],
  ["pricebook", "Price book"],
  ["matrix", "Discount and approval matrix"],
  ["rules", "Rules"],
  ["clauses", "Clause library"],
  ["templates", "Templates"],
] as const;

const bhd = (f: number | undefined) => (f === undefined ? "" : formatAmount(f));

function Products() {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Products and approved descriptions</CardTitle>
          <CardDescription>
            Catalogue {CATALOG.version}, owner {CATALOG.owner}, approved {CATALOG.approvedOn}. Only three standard services.
          </CardDescription>
        </div>
        <Badge tone="warn">Arabic text: {(CATALOG as unknown as { arabicReviewStatus: string }).arabicReviewStatus}</Badge>
      </CardHeader>
      <div className="divide-y divide-line">
        {(["DIA", "SDW", "SIP"] as const).map((f) => (
          <div key={f} className="px-4 py-3">
            <div className="mb-1 font-semibold">
              {CATALOG.families[f].name} <span className="font-mono text-[12px] text-ink-3">{f}</span>
            </div>
            <div className="grid gap-3 text-[13px] lg:grid-cols-2">
              <p className="text-ink-2">{CATALOG.families[f].description}</p>
              <p className="font-ar text-ink-2" dir="rtl" lang="ar">
                {CATALOG.families[f].descriptionAr}
              </p>
            </div>
            <table className="mt-2 w-full text-[13px]">
              <tbody>
                {Object.entries(CATALOG.items)
                  .filter(([sku]) => PRICEBOOK.items[sku]?.family === f)
                  .map(([sku, it]) => (
                    <tr key={sku} className="border-t border-line align-top">
                      <td className="w-40 py-1.5 pr-3 font-mono">{sku}</td>
                      <td className="w-56 py-1.5 pr-3 font-medium">{it.name}</td>
                      <td className="py-1.5 pr-3 text-ink-3">{it.description ?? "Uses the family description."}</td>
                      <td className="w-60 py-1.5 font-ar text-ink-3" dir="rtl" lang="ar">
                        {it.nameAr}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Pricebook() {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Price book {PRICEBOOK.version}</CardTitle>
            <CardDescription>
              Effective {PRICEBOOK.effectiveFrom}, owner {PRICEBOOK.owner}. All values in BHD excl. VAT, stored as integer fils. Illustrative, not Kalaam prices.
            </CardDescription>
          </div>
          <Badge tone="primary">
            <Lock /> Active
          </Badge>
        </CardHeader>
        <table className="w-full text-[13px]" data-testid="pricebook-table">
          <thead>
            <tr className="border-b border-line bg-surface-2 text-left text-ink-3">
              <th className="px-4 py-2 font-medium">Code</th>
              <th className="px-3 py-2 font-medium">Item</th>
              <th className="px-3 py-2 font-medium">Kind</th>
              <th className="px-3 py-2 text-right font-medium">MRC</th>
              <th className="px-3 py-2 text-right font-medium">NRC</th>
              <th className="px-4 py-2 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(PRICEBOOK.items).map(([sku, it]) => (
              <tr key={sku} className="border-b border-line">
                <td className="px-4 py-1.5 font-mono">{sku}</td>
                <td className="px-3 py-1.5">{CATALOG.items[sku]?.name ?? sku}</td>
                <td className="px-3 py-1.5">{it.kind}</td>
                <td className="tabular px-3 py-1.5 text-right">{it.tiers ? it.tiers.map((t) => bhd(t.mrcFils)).join(" / ") : it.rateBp ? `${it.rateBp / 100}%` : bhd(it.mrcFils)}</td>
                <td className="tabular px-3 py-1.5 text-right">{bhd(it.nrcFils)}</td>
                <td className="px-4 py-1.5 text-ink-3">
                  {it.kind === "core" ? "Term multiplier applies. " : ""}
                  {it.tiers ? "Tiers 10 to 29, 30 to 59, 60+. " : ""}
                  {it.waivable ? "Waivable. " : it.kind === "nrc" ? "Never waived. " : ""}
                  {it.minBandwidthMbps ? `Needs ${it.minBandwidthMbps} Mbps or more. ` : ""}
                  {it.maxPerSite ? `Max ${it.maxPerSite} per site.` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Rates and history</CardTitle>
        </CardHeader>
        <CardBody className="grid gap-6 md:grid-cols-2">
          <ul className="space-y-1 text-[14px]">
            <li>Term multipliers: 12 months x1.00, 24 months x0.95, 36 months x0.90</li>
            <li>Minimum terms: DIA 12, SIP 12, SD-WAN 24 months</li>
            <li>Premium SLA: 15% of the term-adjusted bandwidth line</li>
            <li>SD-WAN and DIA bundle: minus 7% of edge lines, 3 or more sites</li>
            <li>VAT 10%, rounding half up to the fil at each step</li>
          </ul>
          <table className="w-full text-[13px]">
            <tbody>
              {PRICEBOOK.history.map((h) => (
                <tr key={h.version} className="border-b border-line align-top">
                  <td className="py-1.5 pr-3 font-mono">{h.version}</td>
                  <td className="py-1.5 pr-3">{h.effectiveFrom}</td>
                  <td className="py-1.5 text-ink-3">{h.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}

function Matrix() {
  const matrix = useStudio((s) => s.matrix);
  const log = useStudio((s) => s.matrixLog);
  const role = useStudio((s) => s.role);
  const update = useStudio((s) => s.updateMatrix);
  const bands = [...matrix.discountBands].sort((a, b) => a.maxBp - b.maxBp);
  const [form, setForm] = useState({ b1: bands[0].maxBp / 100, b2: bands[1].maxBp / 100, b3: bands[2].maxBp / 100, tcv: matrix.tcvThresholdFils / 1000, margin: matrix.minMarginBp / 100, hours: matrix.targetTurnaroundHours });
  const editable = role === "sales-operations";
  function save() {
    const vals = { b1: Math.round(form.b1 * 100), b2: Math.round(form.b2 * 100), b3: Math.round(form.b3 * 100) };
    if (!(vals.b1 < vals.b2 && vals.b2 < vals.b3)) {
      toast.error("Bands must increase: no approval < Head of Enterprise Sales < CCO and Finance.");
      return;
    }
    const next: ApprovalMatrix = {
      ...matrix,
      discountBands: [
        { ...bands[0], maxBp: vals.b1 },
        { ...bands[1], maxBp: vals.b2 },
        { ...bands[2], maxBp: vals.b3 },
      ],
      nonStandardAboveBp: vals.b3,
      tcvThresholdFils: Math.round(form.tcv * 1000),
      minMarginBp: Math.round(form.margin * 100),
      targetTurnaroundHours: form.hours,
    };
    const changes: { field: string; from: string; to: string }[] = [];
    const cmp = (field: string, a: string, b: string) => a !== b && changes.push({ field, from: a, to: b });
    cmp("No approval up to", formatBp1(bands[0].maxBp), formatBp1(vals.b1));
    cmp("Head of Enterprise Sales up to", formatBp1(bands[1].maxBp), formatBp1(vals.b2));
    cmp("CCO and Finance up to", formatBp1(bands[2].maxBp), formatBp1(vals.b3));
    cmp("TCV threshold", `BHD ${formatAmount(matrix.tcvThresholdFils)}`, `BHD ${formatAmount(next.tcvThresholdFils)}`);
    cmp("Margin floor", formatBp1(matrix.minMarginBp), formatBp1(next.minMarginBp));
    cmp("Target turnaround", `${matrix.targetTurnaroundHours} h`, `${form.hours} h`);
    if (!changes.length) {
      toast.message("No changes to save.");
      return;
    }
    update(next, changes);
    toast.success("Approval matrix updated", { description: "Applies to new drafts from now on. Existing drafts keep the matrix they were created with." });
  }
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Approval matrix {matrix.version}</CardTitle>
            <CardDescription>Owner Sales Operations. Changes are logged and apply to new drafts only.</CardDescription>
          </div>
          {editable ? (
            <Button onClick={save} data-testid="save-matrix">
              <Save /> Save changes
            </Button>
          ) : (
            <Badge tone="warn">Read-only for {ROLE_LABEL[role]}</Badge>
          )}
        </CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-3">
          <Field label="No approval up to (%)" htmlFor="m-b1">
            <Input id="m-b1" type="number" step={0.5} value={form.b1} disabled={!editable} onChange={(e) => setForm({ ...form, b1: Number(e.target.value) })} data-testid="matrix-b1" />
          </Field>
          <Field label="Head of Enterprise Sales up to (%)" htmlFor="m-b2">
            <Input id="m-b2" type="number" step={0.5} value={form.b2} disabled={!editable} onChange={(e) => setForm({ ...form, b2: Number(e.target.value) })} />
          </Field>
          <Field label="CCO and Commercial Finance up to (%), non-standard above" htmlFor="m-b3">
            <Input id="m-b3" type="number" step={0.5} value={form.b3} disabled={!editable} onChange={(e) => setForm({ ...form, b3: Number(e.target.value) })} />
          </Field>
          <Field label="Commercial Finance above TCV excl. VAT (BHD)" htmlFor="m-tcv">
            <Input id="m-tcv" type="number" step={1000} value={form.tcv} disabled={!editable} onChange={(e) => setForm({ ...form, tcv: Number(e.target.value) })} />
          </Field>
          <Field label="Commercial Finance below gross margin (%)" htmlFor="m-margin">
            <Input id="m-margin" type="number" step={1} value={form.margin} disabled={!editable} onChange={(e) => setForm({ ...form, margin: Number(e.target.value) })} />
          </Field>
          <Field label="Target turnaround (business hours)" htmlFor="m-hours">
            <Input id="m-hours" type="number" step={1} value={form.hours} disabled={!editable} onChange={(e) => setForm({ ...form, hours: Number(e.target.value) })} />
          </Field>
          <div className="sm:col-span-3 text-[13px] text-ink-3">
            Fixed triggers: installation waiver at 24 months routes to {APPROVER_LABEL[matrix.waiver24Role]}. Any off-net site and Premium SLA on an off-net site route to {APPROVER_LABEL[matrix.offnetRole]}. Routing order: {matrix.order.map((r) => APPROVER_LABEL[r]).join(", ")}.
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Change log</CardTitle>
        </CardHeader>
        {log.length === 0 ? (
          <CardBody className="text-[14px] text-ink-3">No changes in this session. Baseline {DEFAULT_MATRIX_VERSION}.</CardBody>
        ) : (
          <table className="w-full text-[13px]" data-testid="matrix-log">
            <tbody>
              {log.map((l, i) => (
                <tr key={i} className="border-b border-line">
                  <td className="px-4 py-1.5 text-ink-3">{shortDateTime(l.at)}</td>
                  <td className="px-3 py-1.5">{ROLE_LABEL[l.role]}</td>
                  <td className="px-3 py-1.5 font-mono">{l.version}</td>
                  <td className="px-3 py-1.5 font-medium">{l.field}</td>
                  <td className="px-4 py-1.5">
                    {l.from} to {l.to}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
const DEFAULT_MATRIX_VERSION = "AM-2026.3";

function Rules() {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Rules {RULES.version}</CardTitle>
          <CardDescription>Read-only. Rules are data evaluated by the engine. Each has a severity, a defect class and an owner department.</CardDescription>
        </div>
      </CardHeader>
      <table className="w-full text-[13px]" data-testid="rules-table">
        <thead>
          <tr className="border-b border-line bg-surface-2 text-left text-ink-3">
            <th className="px-4 py-2 font-medium">ID</th>
            <th className="px-3 py-2 font-medium">Severity</th>
            <th className="px-3 py-2 font-medium">Class</th>
            <th className="px-3 py-2 font-medium">Owner</th>
            <th className="px-4 py-2 font-medium">Message</th>
          </tr>
        </thead>
        <tbody>
          {RULES.rules.map((r) => (
            <tr key={r.id} className="border-b border-line align-top">
              <td className="px-4 py-1.5 font-mono font-medium">{r.id}</td>
              <td className="px-3 py-1.5">
                <Badge tone={r.severity === "Block" ? "bad" : "warn"}>{r.severity}</Badge>
              </td>
              <td className="px-3 py-1.5 font-mono">{r.defectClass}</td>
              <td className="px-3 py-1.5">{r.owner}</td>
              <td className="px-4 py-1.5 text-ink-2">
                {r.message}
                {r.resolvedByApproval ? <Badge tone="neutral" className="ml-1">Resolved by approval</Badge> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function Clauses() {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Clause library {CLAUSES.en.library}</CardTitle>
          <CardDescription>
            Owner {CLAUSES.en.owner}, approved {CLAUSES.en.approvedOn}. SLA annex {CLAUSES.en.slaAnnex}. Users cannot change clause wording.
          </CardDescription>
        </div>
        <Badge tone="primary">
          <Lock /> Locked
        </Badge>
      </CardHeader>
      <div className="divide-y divide-line">
        {CLAUSES.en.clauses.map((c, i) => (
          <div key={c.id} className="grid gap-4 px-4 py-3 text-[13px] lg:grid-cols-2">
            <div>
              <div className="font-semibold">
                <span className="font-mono text-ink-3">{c.id}</span> {c.title}
              </div>
              <p className="text-ink-2">{c.text}</p>
            </div>
            <div dir="rtl" lang="ar" className="font-ar">
              <div className="font-semibold">{CLAUSES.ar.clauses[i]?.title}</div>
              <p className="text-ink-2">{CLAUSES.ar.clauses[i]?.text}</p>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Templates() {
  const sample = useMemo(() => sampleSnapshot(), []);
  const [lang, setLang] = useState<Lang>("en");
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    try {
      const { url } = await renderPdf(sample.snapshot, sample.fingerprint, lang);
      const a = document.createElement("a");
      a.href = url;
      a.download = pdfFileName("KT-TPL-STD-3.2-sample", "1.0", lang);
      a.click();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Master template</CardTitle>
            <CardDescription>Owner {TEMPLATES.owner}. Every customer-facing PDF is rendered by the current locked version. Fonts, colors, layout, section order and clause wording cannot be changed by users.</CardDescription>
          </div>
        </CardHeader>
        <table className="w-full text-[13px]" data-testid="templates-table">
          <thead>
            <tr className="border-b border-line bg-surface-2 text-left text-ink-3">
              <th className="px-4 py-2 font-medium">Version</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Approved</th>
              <th className="px-3 py-2 font-medium">Brand tokens</th>
              <th className="px-4 py-2 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody>
            {TEMPLATES.versions.map((v) => (
              <tr key={v.version} className="border-b border-line">
                <td className="px-4 py-1.5 font-mono font-medium">{v.version}</td>
                <td className="px-3 py-1.5">
                  <Badge tone={v.status === "Current" ? "ok" : "neutral"}>{v.status}</Badge> {v.locked ? <Badge tone="primary"><Lock /> Locked</Badge> : null}
                </td>
                <td className="px-3 py-1.5">
                  {v.approvedOn} by {v.approvedBy}
                </td>
                <td className="px-3 py-1.5 font-mono">{v.brandTokens}</td>
                <td className="px-4 py-1.5 text-ink-3">{v.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <CardBody className="text-[13px] text-ink-3">Sections in order: {TEMPLATES.sections.join(", ")}. Footer on every page: reference, version, page X of Y, template, clause library, Confidential, demonstration line. Watermark DEMONSTRATION.</CardBody>
      </Card>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Preview</CardTitle>
            <CardDescription>Sample content from the Scenario A configuration, rendered by the same component as every PDF.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Segmented label="Preview language" value={lang} onChange={setLang} options={[{ value: "en" as Lang, label: "English" }, { value: "ar" as Lang, label: "Arabic" }]} testId="template-lang" />
            <Button variant="secondary" onClick={download} disabled={busy} data-testid="template-pdf">
              <Download /> {busy ? "Rendering" : "Sample PDF"}
            </Button>
          </div>
        </CardHeader>
        <CardBody>
          <DocumentPreview snapshot={sample.snapshot} lang={lang} fingerprint={sample.fingerprint} height={760} />
        </CardBody>
      </Card>
    </div>
  );
}

export default function AdminPage() {
  const params = useParams<{ tab?: string[] }>();
  const router = useRouter();
  const role = useStudio((s) => s.role);
  const setRole = useStudio((s) => s.setRole);
  const tab = params.tab?.[0] ?? "products";
  return (
    <div className="space-y-4">
      <PageHeader title="Admin" kicker="Sales Operations" description="Governed reference data: catalogue, price book, approval matrix, rules, clause library and templates. Every change is versioned and logged." />
      {role !== "sales-operations" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-[6px] border border-warn/30 bg-warn-soft px-3 py-2 text-[14px] text-warn">
          <ShieldAlert className="size-4" />
          <span className="flex-1">Admin is owned by Sales Operations. You are viewing as {ROLE_LABEL[role]}, so everything is read-only.</span>
          <Button size="sm" variant="secondary" onClick={() => setRole("sales-operations")} data-testid="switch-salesops">
            Switch to Sales Operations
          </Button>
        </div>
      ) : null}
      <Tabs value={tab} onValueChange={(v) => router.replace(`/admin/${v}`)}>
        <TabsList className="flex-wrap">
          {TABS.map(([k, label]) => (
            <TabsTrigger key={k} value={k} data-testid={`admin-tab-${k}`}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="products">
          <Products />
        </TabsContent>
        <TabsContent value="pricebook">
          <Pricebook />
        </TabsContent>
        <TabsContent value="matrix">
          <InfoNote className="mb-4">Try it: lower &quot;No approval up to&quot; to 2%, save, then start a new proposal at 3%. The new draft routes to Head of Enterprise Sales.</InfoNote>
          <Matrix />
        </TabsContent>
        <TabsContent value="rules">
          <Rules />
        </TabsContent>
        <TabsContent value="clauses">
          <Clauses />
        </TabsContent>
        <TabsContent value="templates">
          <Templates />
        </TabsContent>
      </Tabs>
    </div>
  );
}
