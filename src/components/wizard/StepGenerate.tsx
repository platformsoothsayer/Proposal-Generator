"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Circle, Download, Loader2, RefreshCw, Send, Trophy, XCircle, Fingerprint } from "lucide-react";
import { toast } from "sonner";
import type { Lang } from "@/lib/engine/types";
import { LOST_REASONS } from "@/lib/model";
import { cachedPdf, pdfFileName, renderPdf } from "@/lib/pdf-client";
import { useStudio } from "@/lib/store";
import { todayIso } from "@/lib/dates";
import { formatDuration } from "@/lib/workflow";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Dialog, DialogContent, DialogClose } from "@/components/ui/overlay";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/misc";
import { cn } from "@/components/ui/cn";
import { InfoNote } from "@/components/app/common";
import { useWizard } from "./context";

type Stage = "idle" | "assembling" | "en" | "ar" | "sealing" | "done" | "error";
const LANG_NAME: Record<Lang, string> = { en: "English", ar: "Arabic" };
const running = new Set<string>();

function CloseActions() {
  const { p } = useWizard();
  const markSent = useStudio((s) => s.markSent);
  const accept = useStudio((s) => s.recordAcceptance);
  const lose = useStudio((s) => s.markLost);
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [lostOpen, setLostOpen] = useState(false);
  const [date, setDate] = useState(todayIso());
  const [name, setName] = useState("");
  const [reason, setReason] = useState<string>(LOST_REASONS[0]);
  return (
    <div className="flex flex-wrap gap-2">
      {p.status === "Generated" ? (
        <Button onClick={() => { markSent(p.id); toast.success("Marked as sent", { description: "The version is now read-only. Any change creates the next major version." }); }} data-testid="mark-sent">
          <Send /> Mark as sent
        </Button>
      ) : null}
      {p.status === "Sent" || p.status === "Expired" ? (
        <>
          {p.status === "Sent" ? (
            <Button variant="success" onClick={() => setAcceptOpen(true)} data-testid="record-acceptance">
              <Trophy /> Record acceptance
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => setLostOpen(true)} data-testid="mark-lost">
            <XCircle /> Mark as lost
          </Button>
        </>
      ) : null}
      <Dialog open={acceptOpen} onOpenChange={setAcceptOpen}>
        <DialogContent title="Record acceptance" description="Records the customer signature. Quote-to-close is measured from the first sent version.">
          <div className="space-y-3">
            <Field label="Acceptance date" htmlFor="acc-date">
              <Input id="acc-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Signatory name" htmlFor="acc-name">
              <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} data-testid="signatory" />
            </Field>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <Button
                disabled={!name.trim()}
                data-testid="confirm-acceptance"
                onClick={() => {
                  accept(p.id, date, name);
                  setAcceptOpen(false);
                  toast.success("Acceptance recorded");
                }}
              >
                Record acceptance
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={lostOpen} onOpenChange={setLostOpen}>
        <DialogContent title="Mark as lost" description="Closes the proposal. The reason feeds win and loss reporting.">
          <div className="space-y-3">
            <Field label="Reason" htmlFor="lost-reason">
              <Select id="lost-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
                {LOST_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </Field>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="secondary">Cancel</Button>
              </DialogClose>
              <Button
                variant="danger"
                onClick={() => {
                  lose(p.id, reason);
                  setLostOpen(false);
                  toast.message("Marked as lost");
                }}
              >
                Mark as lost
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function StepGenerate() {
  const { p, goTo } = useWizard();
  const params = useSearchParams();
  const documentReady = useStudio((s) => s.documentReady);
  const latest = p.versions[p.versions.length - 1];
  const generated = !!latest && (["Generated", "Sent", "Accepted", "Lost", "Expired"] as const).includes(p.status as "Generated");
  const langs = useMemo(() => latest?.snapshot.content.languages ?? [], [latest]);
  const [stage, setStage] = useState<Stage>("idle");
  const [urls, setUrls] = useState<Partial<Record<Lang, string>>>(() => Object.fromEntries(langs.map((l) => [l, latest ? cachedPdf(latest.fingerprint, l) : null]).filter(([, u]) => u)) as Partial<Record<Lang, string>>);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Lang>(langs[0] ?? "en");
  const announced = useRef(false);

  async function run(force: boolean) {
    if (!latest) return;
    const key = `${latest.fingerprint}`;
    if (running.has(key)) return;
    running.add(key);
    setError(null);
    try {
      setStage("assembling");
      await new Promise((r) => setTimeout(r, 250));
      for (const l of langs) {
        setStage(l);
        const { url, ms } = await renderPdf(latest.snapshot, latest.fingerprint, l, force);
        setUrls((u) => ({ ...u, [l]: url }));
        const docs = useStudio.getState().proposals.find((x) => x.id === p.id)?.versions.at(-1)?.documents ?? [];
        if (force || !docs.some((d) => d.lang === l)) documentReady(p.id, l, ms || null);
      }
      setStage("sealing");
      await new Promise((r) => setTimeout(r, 250));
      setStage("done");
      const fresh = useStudio.getState().proposals.find((x) => x.id === p.id)?.versions.at(-1);
      if (fresh?.timer && !announced.current && !force) {
        announced.current = true;
        toast.success(`Proposal ready in ${formatDuration(fresh.timer.activeSeconds)}`, { description: `Active time${fresh.timer.pausedSeconds ? `, excluding ${formatDuration(fresh.timer.pausedSeconds)} of approval wait` : ""}. Target 2 min.` });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStage("error");
    } finally {
      running.delete(key);
    }
  }

  useEffect(() => {
    if (!generated || !latest) return;
    const missing = langs.some((l) => !cachedPdf(latest.fingerprint, l));
    const t = setTimeout(() => (missing ? void run(false) : setStage("done")), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generated, latest?.fingerprint, params]);

  if (!generated || !latest) {
    return (
      <Card>
        <CardBody className="space-y-3">
          <p className="text-[14px]">
            {p.status === "AwaitingApproval" ? "This version is awaiting approval. The PDF can be generated once every required approval is granted." : p.status === "Approved" ? "All approvals are granted. Generate the PDF from the Review step." : "Complete the review and preflight first."}
          </p>
          <Button variant="secondary" onClick={() => goTo(6)}>
            Go to Review
          </Button>
        </CardBody>
      </Card>
    );
  }

  const steps: { key: Stage; label: string }[] = [{ key: "assembling", label: "Assembling content" }, ...langs.map((l) => ({ key: l as Stage, label: `Rendering ${LANG_NAME[l]}` })), { key: "sealing", label: "Sealing version" }];
  const order = steps.map((s) => s.key);
  const idx = stage === "done" ? order.length : order.indexOf(stage);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Generate</CardTitle>
            <CardDescription>PDFs are rendered on the server by headless Chromium from the sealed snapshot of v{latest.version}.</CardDescription>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void run(true)} disabled={stage !== "done" && stage !== "error"} data-testid="regenerate">
            <RefreshCw /> Regenerate
          </Button>
        </CardHeader>
        <CardBody className="space-y-3">
          <ol className="flex flex-wrap gap-4" aria-live="polite" data-testid="generate-progress" data-stage={stage}>
            {steps.map((s, i) => (
              <li key={s.key} className={cn("flex items-center gap-1.5 text-[14px]", i < idx ? "text-ok" : i === idx ? "font-semibold text-primary" : "text-ink-3")}>
                {i < idx ? <CheckCircle2 className="size-4" /> : i === idx ? <Loader2 className="size-4 animate-spin" /> : <Circle className="size-4" />}
                {s.label}
              </li>
            ))}
          </ol>
          {error ? <div className="rounded-[4px] border border-bad/30 bg-bad-soft px-3 py-2 text-[13px] text-bad">PDF rendering failed: {error}. Use Regenerate to try again.</div> : null}
          <div className="grid gap-2 text-[13px] sm:grid-cols-3">
            <div className="flex items-center gap-1.5">
              <Fingerprint className="size-4 text-ink-3" />
              <span>Fingerprint</span>
              <code className="font-mono text-ink" data-testid="fingerprint" title={latest.fingerprint}>
                {latest.fingerprint.slice(0, 16)}
              </code>
            </div>
            <div>
              Template <span className="font-mono">{latest.templateVersion}</span>, clauses <span className="font-mono">{latest.clauseLibraryVersion}</span>, price book <span className="font-mono">{latest.priceBookVersion}</span>
            </div>
            <div data-testid="active-time" data-seconds={latest.timer?.activeSeconds ?? ""}>
              {latest.timer ? (
                <>
                  Active time <strong>{formatDuration(latest.timer.activeSeconds)}</strong> {latest.timer.underTarget ? <Badge tone="ok">Under 2 min</Badge> : <Badge tone="orange">Over 2 min</Badge>}
                </>
              ) : p.timer.stoppedAt ? (
                "Not timed (Scope example)"
              ) : (
                "Stopwatch running"
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <Tabs value={tab} onValueChange={(v) => setTab(v as Lang)}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-2">
            <TabsList className="border-b-0">
              {langs.map((l) => (
                <TabsTrigger key={l} value={l} data-testid={`pdf-tab-${l}`}>
                  {LANG_NAME[l]}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex gap-2">
              {langs.map((l) =>
                urls[l] ? (
                  <Button key={l} asChild size="sm" variant={l === tab ? "primary" : "secondary"}>
                    <a href={urls[l]} download={pdfFileName(p.ref, latest.version, l)} data-testid={`download-${l}`}>
                      <Download /> {LANG_NAME[l]} PDF
                    </a>
                  </Button>
                ) : (
                  <Button key={l} size="sm" variant="secondary" disabled>
                    <Download /> {LANG_NAME[l]} PDF
                  </Button>
                ),
              )}
            </div>
          </div>
          {langs.map((l) => (
            <TabsContent key={l} value={l} className="px-4 pb-4">
              {urls[l] ? <iframe src={urls[l]} title={`${p.ref} v${latest.version} ${LANG_NAME[l]} PDF`} className="h-[760px] w-full rounded-[4px] border border-line bg-surface-3" data-testid={`pdf-viewer-${l}`} /> : <Skeleton className="h-[760px] w-full" />}
            </TabsContent>
          ))}
        </Tabs>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Send and close</CardTitle>
            <CardDescription>Sending locks the version. Quote-to-close runs from the first sent version to acceptance.</CardDescription>
          </div>
          <CloseActions />
        </CardHeader>
        {p.status === "Accepted" ? (
          <CardBody>
            <InfoNote>
              Accepted on {p.acceptedAt} by {p.signatory}.
            </InfoNote>
          </CardBody>
        ) : p.status === "Lost" ? (
          <CardBody>
            <InfoNote>Lost. Reason: {p.lostReason}.</InfoNote>
          </CardBody>
        ) : null}
      </Card>
    </div>
  );
}
