"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, ArrowRight, AlertOctagon, Cpu } from "lucide-react";
import { toast } from "sonner";
import { SAMPLE_EMAILS } from "@/lib/intake/samples";
import type { Extraction } from "@/lib/intake/schema";
import { prefillFromExtraction } from "@/lib/intake/prefill";
import { useStudio } from "@/lib/store";
import { todayIso } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/form";
import { PageHeader, Skeleton } from "@/components/ui/misc";
import { InfoNote } from "@/components/app/common";
import { cn } from "@/components/ui/cn";

function Highlighted({ text, phrases, active }: { text: string; phrases: string[]; active: string | null }) {
  const ranges: [number, number, string][] = [];
  for (const p of phrases) {
    if (!p) continue;
    const i = text.indexOf(p);
    if (i >= 0 && !ranges.some(([a, b]) => i < b && i + p.length > a)) ranges.push([i, i + p.length, p]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const parts: React.ReactNode[] = [];
  let pos = 0;
  ranges.forEach(([a, b, p], k) => {
    if (a > pos) parts.push(text.slice(pos, a));
    parts.push(
      <mark key={k} className={cn("rounded-[2px] px-0.5", active === p ? "bg-orange/30 ring-1 ring-orange" : "bg-warn-soft")}>
        {text.slice(a, b)}
      </mark>,
    );
    pos = b;
  });
  parts.push(text.slice(pos));
  const ar = /[؀-ۿ]/.test(text);
  return (
    <div dir={ar ? "rtl" : "ltr"} lang={ar ? "ar" : "en"} className={cn("whitespace-pre-wrap rounded-[4px] border border-line bg-surface-2 p-3 text-[14px] leading-relaxed", ar && "font-ar text-[15px]")} data-testid="highlighted-email">
      {parts}
    </div>
  );
}

export default function IntakePage() {
  const router = useRouter();
  const start = useStudio((s) => s.startProposal);
  const setRole = useStudio((s) => s.setRole);
  const role = useStudio((s) => s.role);
  const [sample, setSample] = useState<string>("B");
  const [text, setText] = useState<string>(SAMPLE_EMAILS[1].text);
  const [result, setResult] = useState<Extraction | null>(null);
  const [loading, setLoading] = useState(false);
  const [engine, setEngine] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    void fetch("/api/intake").then((r) => r.json()).then((d) => setEngine(d.engine));
  }, []);
  const prefill = useMemo(() => {
    if (!result?.account) return null;
    try {
      return prefillFromExtraction(result, todayIso());
    } catch {
      return null;
    }
  }, [result]);

  async function extract() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/intake", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Extraction failed");
      setResult(data as Extraction);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function useDetails() {
    if (!result || !prefill) return;
    if (role !== "account-manager") setRole("account-manager");
    const id = start(prefill.input, "intake", { engine: result.engine, sample: SAMPLE_EMAILS.find((s) => s.text === text)?.id ?? null, extractedAt: Date.now() });
    toast.success("Draft created from the customer request", { description: "The stopwatch has started. Check each step, the price book sets every price." });
    router.push(`/proposals/${id}/edit?step=1`);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Assisted intake"
        description="Turn a customer email into a pre-filled draft in seconds. The parser helps with intake, the rules set the prices, and the template sets the layout."
        actions={engine ? <Badge tone={engine === "llm" ? "accent" : "neutral"}><Cpu /> Engine: {engine === "llm" ? "language model" : "rules engine"}</Badge> : null}
      />
      <InfoNote>Extraction never sets prices and never creates customers. It proposes configuration values for a customer that already exists in the CRM. If there is no CRM match, the flow stops.</InfoNote>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Customer request</CardTitle>
            <CardDescription>Paste an email in English or Arabic, or pick a sample.</CardDescription>
          </div>
          <Select
            aria-label="Sample email"
            className="w-80"
            value={sample}
            data-testid="sample-select"
            onChange={(e) => {
              setSample(e.target.value);
              const s = SAMPLE_EMAILS.find((x) => x.id === e.target.value);
              if (s) setText(s.text);
              setResult(null);
            }}
          >
            {SAMPLE_EMAILS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
            <option value="custom">Paste my own</option>
          </Select>
        </CardHeader>
        <CardBody className="space-y-3">
          <Textarea rows={5} value={text} onChange={(e) => { setText(e.target.value); setSample("custom"); setResult(null); }} dir={/[؀-ۿ]/.test(text) ? "rtl" : "ltr"} aria-label="Email text" data-testid="intake-text" />
          <div className="flex justify-end">
            <Button onClick={extract} disabled={loading || text.trim().length < 10} data-testid="extract">
              <Sparkles /> {loading ? "Extracting" : "Extract"}
            </Button>
          </div>
        </CardBody>
      </Card>

      {loading ? <Skeleton className="h-64 w-full" /> : null}
      {result ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Extracted fields</CardTitle>
                <CardDescription>Hover a row to see its source phrase in the email.</CardDescription>
              </div>
              <Badge tone={result.engine === "llm" ? "accent" : "primary"} data-testid="engine-badge">
                {result.engineNote}
              </Badge>
            </CardHeader>
            {!result.account ? (
              <CardBody>
                <div className="flex items-center gap-2 rounded-[4px] border border-bad/30 bg-bad-soft px-3 py-2 text-[14px] font-semibold text-bad" data-testid="no-match">
                  <AlertOctagon className="size-4" /> No matching CRM account
                </div>
                <p className="mt-2 text-[13px] text-ink-3">Intake stops here. Customers are created in the CRM, not in the proposal tool.</p>
              </CardBody>
            ) : (
              <table className="w-full text-[14px]" data-testid="extracted-fields">
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
                    <th className="px-4 py-2 font-medium">Field</th>
                    <th className="px-3 py-2 font-medium">Value</th>
                    <th className="px-3 py-2 font-medium">Confidence</th>
                    <th className="px-4 py-2 font-medium">Source phrase</th>
                  </tr>
                </thead>
                <tbody>
                  {result.fields.map((f, i) => (
                    <tr key={i} className="border-b border-line hover:bg-surface-2" onMouseEnter={() => setActive(f.phrase)} onMouseLeave={() => setActive(null)} data-testid={`field-${f.key}`}>
                      <td className="px-4 py-1.5 text-ink-2">{f.label}</td>
                      <td className="px-3 py-1.5 font-medium">{f.value}</td>
                      <td className="px-3 py-1.5">
                        <Badge tone={f.confidence >= 0.85 ? "ok" : f.confidence >= 0.7 ? "warn" : "neutral"}>{Math.round(f.confidence * 100)}%</Badge>
                      </td>
                      <td className="px-4 py-1.5 text-[13px] text-ink-3" dir="auto">
                        {f.phrase ? `"${f.phrase}"` : "Default"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Email with source phrases</CardTitle>
              </CardHeader>
              <CardBody>
                <Highlighted text={text} phrases={result.fields.map((f) => f.phrase)} active={active} />
              </CardBody>
            </Card>
            {prefill ? (
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Draft to be created</CardTitle>
                    <CardDescription>
                      {prefill.input.sites.length} site{prefill.input.sites.length > 1 ? "s" : ""}, {prefill.input.term} months, discount {prefill.input.discountBp / 100}% requested. Opportunity {prefill.opportunityId}.
                    </CardDescription>
                  </div>
                </CardHeader>
                <CardBody className="space-y-3">
                  {prefill.defaults.length ? (
                    <ul className="list-disc space-y-1 pl-5 text-[13px] text-ink-2">
                      {prefill.defaults.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  ) : null}
                  <Button onClick={useDetails} data-testid="use-details">
                    Use these details <ArrowRight />
                  </Button>
                </CardBody>
              </Card>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
