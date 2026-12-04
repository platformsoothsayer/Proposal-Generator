"use client";
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Download, ExternalLink, Pencil, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { account as getAccount, opportunity as getOpportunity } from "@/lib/crm/data";
import { APPROVER_LABEL } from "@/lib/engine/approvals";
import { formatAmount, formatBp } from "@/lib/engine/money";
import { fingerprint as computeFingerprint } from "@/lib/engine/fingerprint";
import { STATUS_LABEL } from "@/lib/engine/status";
import type { Lang } from "@/lib/engine/types";
import { diffSnapshots } from "@/lib/diff";
import { diffDays, shortDateTime, todayIso } from "@/lib/dates";
import { sampleHistory } from "@/lib/history";
import { useProposal } from "@/lib/hooks";
import { MARGIN_ROLES, ROLE_LABEL } from "@/lib/model";
import { pdfFileName, renderPdf } from "@/lib/pdf-client";
import { useStudio } from "@/lib/store";
import { describeLine, formatDuration } from "@/lib/workflow";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { Kv, PageHeader, Skeleton } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApprovalChain } from "@/components/app/ApprovalChain";
import { DiffTable } from "@/components/app/DiffTable";
import { Bhd, EmptyState, InfoNote, StatusBadge, TextLink } from "@/components/app/common";

function SampleDetail({ id }: { id: string }) {
  const h = sampleHistory().find((x) => x.id === id);
  if (!h) return <EmptyState title="Proposal not found">It may have been removed by Reset demo. <TextLink href="/proposals">Back to proposals</TextLink></EmptyState>;
  return (
    <div className="space-y-4">
      <PageHeader kicker={<span className="font-mono">{h.ref}</span>} title={h.customer} description={h.title} actions={<StatusBadge status={h.status} />} />
      <InfoNote>Sample history record for illustration. Only the summary is stored, so versions, documents and the audit log are not available for sample records.</InfoNote>
      <Card>
        <CardBody className="grid gap-x-8 sm:grid-cols-2">
          <Kv k="Created" v={h.createdOn} />
          <Kv k="Services" v={h.services.join(", ")} />
          <Kv k="Term" v={`${h.term} months`} />
          <Kv k="Discount" v={formatBp(h.discountBp)} />
          <Kv k="Net MRC excl. VAT" v={<Bhd fils={h.netMrcFils} />} />
          <Kv k="TCV excl. VAT" v={<Bhd fils={h.tcvExVatFils} />} />
          <Kv k="Approvals" v={h.approvals.length ? h.approvals.map((r) => APPROVER_LABEL[r]).join(", ") : "None"} />
          <Kv k="Active time to PDF" v={h.activeSeconds ? formatDuration(h.activeSeconds) : "Not generated"} />
          <Kv k="Template" v={h.templateVersion ?? "Not issued"} />
          <Kv k="Sent" v={h.sentOn ?? "Not sent"} />
          <Kv k="Closed" v={h.closedOn ?? "Open"} />
          <Kv k="Fingerprint" v={h.fingerprint ? <code className="font-mono text-[12px]">{h.fingerprint.slice(0, 16)}</code> : "None"} />
        </CardBody>
      </Card>
    </div>
  );
}

function DocumentsTab({ pid }: { pid: string }) {
  const p = useProposal(pid)!;
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const docRecord = useStudio((s) => s.documentReady);
  async function render(vIndex: number, lang: Lang) {
    const v = p.versions[vIndex];
    const key = `${v.version}-${lang}`;
    setBusy(key);
    try {
      const { url, ms } = await renderPdf(v.snapshot, v.fingerprint, lang, true);
      setLinks((l) => ({ ...l, [key]: url }));
      if (vIndex === p.versions.length - 1 && ["Generated", "Sent", "Accepted", "Lost", "Expired"].includes(p.status)) docRecord(p.id, lang, ms);
      toast.success(`Regenerated v${v.version} ${lang.toUpperCase()} from its snapshot`, { description: `Fingerprint ${v.fingerprint.slice(0, 16)} unchanged.` });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Documents</CardTitle>
          <CardDescription>PDF binaries are not stored. Each version keeps its immutable snapshot, and the PDF is regenerated on demand with the same content and fingerprint.</CardDescription>
        </div>
      </CardHeader>
      <table className="w-full text-[14px]" data-testid="documents-table">
        <thead>
          <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
            <th className="px-4 py-2 font-medium">Version</th>
            <th className="px-3 py-2 font-medium">Template</th>
            <th className="px-3 py-2 font-medium">Fingerprint</th>
            <th className="px-3 py-2 font-medium">Reproducible</th>
            <th className="px-3 py-2 font-medium">Generated</th>
            <th className="px-4 py-2 font-medium">Regenerate</th>
          </tr>
        </thead>
        <tbody>
          {p.versions.map((v, i) => {
            const same = computeFingerprint(v.snapshot) === v.fingerprint;
            return (
              <tr key={v.version} className="border-b border-line align-top">
                <td className="px-4 py-2 font-mono">v{v.version}</td>
                <td className="px-3 py-2 font-mono text-[13px]">{v.templateVersion}</td>
                <td className="px-3 py-2 font-mono text-[13px]" title={v.fingerprint}>
                  {v.fingerprint.slice(0, 16)}
                </td>
                <td className="px-3 py-2">{same ? <Badge tone="ok"><ShieldCheck /> Snapshot verified</Badge> : <Badge tone="bad">Mismatch</Badge>}</td>
                <td className="px-3 py-2 text-[13px]">
                  {v.documents.length ? (
                    v.documents.map((d, j) => (
                      <div key={j}>
                        {d.lang.toUpperCase()} {shortDateTime(d.generatedAt)}
                      </div>
                    ))
                  ) : (
                    <span className="text-ink-3">Not generated</span>
                  )}
                </td>
                <td className="px-4 py-2">
                  <div className="flex flex-wrap gap-2">
                    {(["en", "ar"] as Lang[]).map((lang) => {
                      const key = `${v.version}-${lang}`;
                      return links[key] ? (
                        <span key={lang} className="flex gap-1">
                          <Button asChild size="sm" variant="secondary">
                            <a href={links[key]} target="_blank" rel="noreferrer">
                              <ExternalLink /> {lang.toUpperCase()}
                            </a>
                          </Button>
                          <Button asChild size="sm" variant="ghost">
                            <a href={links[key]} download={pdfFileName(p.ref, v.version, lang)} aria-label={`Download ${lang.toUpperCase()} PDF of v${v.version}`}>
                              <Download />
                            </a>
                          </Button>
                        </span>
                      ) : (
                        <Button key={lang} size="sm" variant="secondary" disabled={busy !== null} onClick={() => void render(i, lang)} data-testid={`regen-${v.version}-${lang}`}>
                          {busy === key ? "Rendering" : `Render ${lang.toUpperCase()}`}
                        </Button>
                      );
                    })}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {p.versions.length === 0 ? <CardBody className="text-[14px] text-ink-3">No sealed versions yet.</CardBody> : null}
    </Card>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const p = useProposal(id);
  const role = useStudio((s) => s.role);
  const [a, setA] = useState<string>("");
  const [b, setB] = useState<string>("");
  const versions = p?.versions ?? [];
  const va = versions.find((v) => v.version === (a || versions[versions.length - 2]?.version));
  const vb = versions.find((v) => v.version === (b || versions[versions.length - 1]?.version));
  const diff = useMemo(() => (va && vb && va !== vb ? diffSnapshots(va.snapshot, vb.snapshot) : []), [va, vb]);
  if (id.startsWith("H")) return <SampleDetail id={id} />;
  if (!p) return <EmptyState title="Proposal not found">This proposal is not in this browser. It may have been removed by Reset demo. <TextLink href="/proposals">Back to proposals</TextLink></EmptyState>;
  const acc = getAccount(p.accountId)!;
  const opp = getOpportunity(p.opportunityId)!;
  const latest = p.versions[p.versions.length - 1];
  const t = latest?.snapshot.totals;
  const tab = params.get("tab") ?? "overview";
  const firstSent = p.versions.find((v) => v.sentAt);
  const showMargin = MARGIN_ROLES.includes(role);

  return (
    <div className="space-y-4">
      <PageHeader
        kicker={<span className="font-mono normal-case">{p.ref}</span>}
        title={acc.legalName}
        description={`${opp.name} · ${opp.id}`}
        actions={
          <>
            <StatusBadge status={p.status} />
            <Badge tone="neutral" className="font-mono">
              {latest ? `v${latest.version}` : "v1.0 draft"}
            </Badge>
            <Badge tone="neutral">Owner: {ROLE_LABEL["account-manager"]}</Badge>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/proposals/${p.id}/edit?step=${p.status === "Draft" ? 1 : p.status === "AwaitingApproval" ? 6 : 7}`} data-testid="open-wizard">
                <Pencil /> Open wizard
              </Link>
            </Button>
          </>
        }
      />
      <Tabs value={tab} onValueChange={(v) => router.replace(`/proposals/${p.id}?tab=${v}`)}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="versions" data-testid="tab-versions">Versions</TabsTrigger>
          <TabsTrigger value="approvals" data-testid="tab-approvals">Approvals</TabsTrigger>
          <TabsTrigger value="documents" data-testid="tab-documents">Documents</TabsTrigger>
          <TabsTrigger value="audit" data-testid="tab-audit">Audit log</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Totals {latest ? `v${latest.version}` : "(draft not sealed)"}</CardTitle>
              </CardHeader>
              <CardBody>
                {t ? (
                  <>
                    <Kv k="Net MRC excl. VAT" v={<Bhd fils={t.netMrc} />} />
                    <Kv k="MRC incl. VAT" v={<Bhd fils={t.mrcInclVat} />} />
                    <Kv k="One-time excl. VAT" v={<Bhd fils={t.nrcTotal} />} />
                    <Kv k="TCV excl. VAT" v={<Bhd fils={t.tcvExVat} strong />} />
                    <Kv k="TCV incl. VAT" v={<Bhd fils={t.tcvInclVat} strong />} />
                    <Kv k="Term and discount" v={`${t.term} months, ${formatBp(t.discountBp)}`} />
                    {showMargin && latest ? <Kv k={<span>Gross margin <Badge tone="solid">Internal</Badge></span>} v={formatBp(latest.internal.marginBp)} /> : null}
                  </>
                ) : (
                  <p className="text-[14px] text-ink-3">Totals are sealed when the proposal is submitted or generated. The wizard shows the live quote.</p>
                )}
              </CardBody>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Measures</CardTitle>
              </CardHeader>
              <CardBody>
                <Kv k="Active time to first PDF" v={latest?.timer ? formatDuration(latest.timer.activeSeconds) : "Running"} />
                <Kv k="Approval wait (excluded)" v={latest?.timer ? formatDuration(latest.timer.pausedSeconds) : "Not yet measured"} />
                <Kv k="First preflight" v={p.firstPreflight ? (p.firstPreflight.blockedClasses.length ? `Blocks in ${p.firstPreflight.blockedClasses.join(", ")}` : "Passed first time") : "Not run"} />
                <Kv k="First sent" v={firstSent?.sentAt ? shortDateTime(firstSent.sentAt) : "Not sent"} />
                <Kv k="Quote-to-close" v={p.acceptedAt && firstSent?.sentAt ? `${Math.max(0, diffDays(new Date(firstSent.sentAt).toISOString().slice(0, 10), p.acceptedAt))} days` : "Open"} />
                <Kv k="Validity" v={latest ? `${latest.snapshot.validUntil}${latest.snapshot.validUntil < todayIso() ? " (passed)" : ""}` : "30 days from issue"} />
              </CardBody>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Status timeline</CardTitle>
              </CardHeader>
              <CardBody>
                <ol className="space-y-1.5 text-[13px]">
                  {p.events
                    .filter((e) => ["Created", "Submitted", "Approval: Approved", "Approval: Changes requested", "Approval: Rejected", "All approvals granted", "Revision started", "Version sealed", "Sent", "Accepted", "Lost", "Expired"].includes(e.action))
                    .map((e) => (
                      <li key={e.id} className="flex gap-2">
                        <span className="tabular w-32 shrink-0 text-ink-3">{shortDateTime(e.at)}</span>
                        <span>
                          <strong>{e.action}</strong>
                          {e.version ? <span className="font-mono text-ink-3"> v{e.version}</span> : null}
                        </span>
                      </li>
                    ))}
                </ol>
              </CardBody>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Sites and services</CardTitle>
            </CardHeader>
            <table className="w-full text-[14px]">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
                  <th className="px-4 py-2 font-medium">Site</th>
                  <th className="px-3 py-2 font-medium">Block</th>
                  <th className="px-3 py-2 font-medium">Coverage</th>
                  <th className="px-4 py-2 font-medium">Lines</th>
                </tr>
              </thead>
              <tbody>
                {(latest?.input ?? p.draft).sites.map((s) => (
                  <tr key={s.id} className="border-b border-line align-top">
                    <td className="px-4 py-2 font-medium">
                      {s.name} {s.isHub && s.sdwan ? <Badge tone="primary">Hub</Badge> : null}
                    </td>
                    <td className="px-3 py-2">{s.address.block}</td>
                    <td className="px-3 py-2">{s.coverage}</td>
                    <td className="px-4 py-2 text-[13px]">
                      {(latest?.snapshot.lines ?? []).filter((l) => l.siteId === s.id).map((l) => (
                        <div key={l.key}>
                          <span className="font-mono">{l.sku}</span> {describeLine(l.sku)} {l.qty > 1 ? `x ${l.qty}` : ""} · {formatAmount(l.amountFils)}
                          {l.waived ? " waived" : ""}
                        </div>
                      ))}
                      {!latest ? <span className="text-ink-3">See live quote in the wizard</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="versions" className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Versions</CardTitle>
                <CardDescription>v1.0 is the first submitted or generated version. Changes before sending create v1.1, v1.2. Sent versions are immutable, and later changes create v2.0.</CardDescription>
              </div>
            </CardHeader>
            <table className="w-full text-[14px]" data-testid="versions-table">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
                  <th className="px-4 py-2 font-medium">Version</th>
                  <th className="px-3 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 font-medium">Author role</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">TCV excl. VAT</th>
                  <th className="px-4 py-2 font-medium">Fingerprint</th>
                </tr>
              </thead>
              <tbody>
                {p.versions.map((v) => (
                  <tr key={v.version} className="border-b border-line">
                    <td className="px-4 py-2 font-mono font-medium">v{v.version}</td>
                    <td className="px-3 py-2">{shortDateTime(v.createdAt)}</td>
                    <td className="px-3 py-2">{ROLE_LABEL[v.authorRole]}</td>
                    <td className="px-3 py-2">
                      <Badge tone={v.sent ? "primary" : v.status === "Superseded" ? "neutral" : "accent"}>{v.status === "ChangesRequested" ? "Changes requested" : v.status}</Badge>
                      {v.sent ? <Badge tone="neutral" className="ml-1">Read-only</Badge> : null}
                    </td>
                    <td className="px-3 py-2">
                      <Bhd fils={v.snapshot.totals.tcvExVat} />
                    </td>
                    <td className="px-4 py-2 font-mono text-[13px]" title={v.fingerprint}>
                      {v.fingerprint.slice(0, 16)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {p.status === "Draft" ? <CardBody className="text-[13px] text-ink-3">A working draft is open and will be sealed as the next version on submission or generation.</CardBody> : null}
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Compare versions</CardTitle>
                <CardDescription>Field-level differences with old and new values and money deltas.</CardDescription>
              </div>
              {versions.length >= 2 ? (
                <div className="flex items-center gap-2">
                  <Select aria-label="From version" value={va?.version ?? ""} onChange={(e) => setA(e.target.value)} className="w-28" data-testid="diff-from">
                    {versions.map((v) => (
                      <option key={v.version} value={v.version}>
                        v{v.version}
                      </option>
                    ))}
                  </Select>
                  <span className="text-ink-3">to</span>
                  <Select aria-label="To version" value={vb?.version ?? ""} onChange={(e) => setB(e.target.value)} className="w-28" data-testid="diff-to">
                    {versions.map((v) => (
                      <option key={v.version} value={v.version}>
                        v{v.version}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : null}
            </CardHeader>
            {versions.length >= 2 ? <DiffTable rows={diff} testId="version-diff" /> : <CardBody className="text-[14px] text-ink-3">At least two versions are needed to compare.</CardBody>}
          </Card>
        </TabsContent>

        <TabsContent value="approvals" className="space-y-4">
          {p.versions.length === 0 ? <Card><CardBody className="text-[14px] text-ink-3">No version has been submitted yet.</CardBody></Card> : null}
          {[...p.versions].reverse().map((v) => (
            <Card key={v.version}>
              <CardHeader>
                <div>
                  <CardTitle>v{v.version}</CardTitle>
                  <CardDescription>{v.approvals.length ? `${v.approvals.length} approval${v.approvals.length > 1 ? "s" : ""} required by matrix ${p.matrix.version}` : "No approval required"}</CardDescription>
                </div>
                <ApprovalChain records={v.approvals} compact />
              </CardHeader>
              {v.approvals.length ? (
                <table className="w-full text-[14px]">
                  <tbody>
                    {v.approvals.map((r) => (
                      <tr key={r.role} className="border-b border-line align-top">
                        <td className="w-56 px-4 py-2 font-medium">{APPROVER_LABEL[r.role]}</td>
                        <td className="px-3 py-2 text-[13px] text-ink-2">{r.reasons.map((x) => x.text).join(" ")}</td>
                        <td className="px-3 py-2">
                          <Badge tone={r.status === "Approved" ? "ok" : r.status === "CarriedForward" ? "accent" : r.status === "Pending" ? "warn" : "bad"}>{r.status === "CarriedForward" ? "Carried forward" : r.status === "ChangesRequested" ? "Changes requested" : r.status}</Badge>
                        </td>
                        <td className="px-4 py-2 text-[13px]">
                          {r.comment ? <span>&quot;{r.comment}&quot;</span> : null}
                          {r.actedAt ? <div className="text-ink-3">{shortDateTime(Date.parse(r.actedAt))}</div> : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="documents">
          <DocumentsTab pid={p.id} />
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Audit log</CardTitle>
                <CardDescription>Every event with timestamp, role, action and details. {p.events.length} events.</CardDescription>
              </div>
            </CardHeader>
            <table className="w-full text-[13px]" data-testid="audit-log">
              <thead>
                <tr className="border-b border-line bg-surface-2 text-left text-ink-3">
                  <th className="px-4 py-2 font-medium">Time</th>
                  <th className="px-3 py-2 font-medium">Role</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Version</th>
                  <th className="px-4 py-2 font-medium">Details</th>
                </tr>
              </thead>
              <tbody>
                {[...p.events].reverse().map((e) => (
                  <tr key={e.id} className="border-b border-line align-top">
                    <td className="tabular whitespace-nowrap px-4 py-1.5 text-ink-3">{shortDateTime(e.at)}</td>
                    <td className="whitespace-nowrap px-3 py-1.5">{e.role === "system" ? "System" : ROLE_LABEL[e.role]}</td>
                    <td className="whitespace-nowrap px-3 py-1.5 font-medium">{e.action}</td>
                    <td className="px-3 py-1.5 font-mono">{e.version ? `v${e.version}` : ""}</td>
                    <td className="px-4 py-1.5 text-ink-2">{e.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>
      </Tabs>
      <p className="text-[12px] text-ink-3">Status: {STATUS_LABEL[p.status]}. Sent versions are read-only. Editing a sent proposal creates the next major version.</p>
    </div>
  );
}

export default function DetailPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Detail />
    </Suspense>
  );
}
