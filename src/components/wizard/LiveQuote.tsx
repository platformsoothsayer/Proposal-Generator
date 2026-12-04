"use client";
import Link from "next/link";
import { AlertOctagon, CheckCircle2, ShieldCheck } from "lucide-react";
import { APPROVER_LABEL } from "@/lib/engine/approvals";
import { formatAmount, formatBp } from "@/lib/engine/money";
import { Badge } from "@/components/ui/badge";
import { Kv } from "@/components/ui/misc";
import { useWizard } from "./context";

export function LiveQuote() {
  const { ev, p, input } = useWizard();
  const t = ev.priced.totals;
  const { routing, preflight } = ev;
  const money = (n: number) => `BHD ${formatAmount(n)}`;
  return (
    <aside className="space-y-3 xl:sticky xl:top-[72px]" aria-label="Live quote" data-testid="live-quote" id="tour-live-quote">
      <div className="rounded-[6px] border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-3 py-2">
          <h2 className="text-[14px] font-semibold">Live quote</h2>
          <Badge tone="neutral">PB-2026.4</Badge>
        </div>
        <div className="px-3 py-2">
          <Kv k="MRC excl. VAT" v={<span data-testid="q-net-mrc">{money(t.netMrc)}</span>} />
          <Kv k="VAT 10%" v={<span data-testid="q-mrc-vat">{money(t.mrcVat)}</span>} />
          <Kv k="MRC incl. VAT" v={<strong data-testid="q-mrc-incl">{money(t.mrcInclVat)}</strong>} />
          <div className="my-1 h-px bg-line" />
          <Kv k="One-time (NRC)" v={<span data-testid="q-nrc">{money(t.nrcTotal)}</span>} />
          {t.nrcWaived > 0 ? <Kv k="Waived" v={<span className="text-ok">{money(t.nrcWaived)}</span>} /> : null}
          <div className="my-1 h-px bg-line" />
          <Kv k="Term" v={`${input.term} months`} />
          <Kv k="TCV excl. VAT" v={<span data-testid="q-tcv-ex">{money(t.tcvExVat)}</span>} />
          <Kv k="TCV incl. VAT" v={<strong data-testid="q-tcv-incl">{money(t.tcvInclVat)}</strong>} />
          <Kv k="Discount" v={<span data-testid="q-discount">{formatBp(input.discountBp)}{t.discount ? ` (${money(-t.discount)})` : ""}</span>} />
        </div>
      </div>

      <div className="rounded-[6px] border border-line bg-surface px-3 py-2">
        <h3 className="mb-1.5 text-[13px] font-semibold text-ink-2">Approvals</h3>
        {routing.nonStandard ? (
          <div className="flex items-start gap-1.5 text-[13px] font-semibold text-bad" data-testid="non-standard">
            <AlertOctagon className="mt-0.5 size-4 shrink-0" /> Non-standard deal. Route to Bid Desk.
          </div>
        ) : routing.required.length === 0 ? (
          <div className="flex items-center gap-1.5 text-[13px] text-ok" data-testid="no-approvals">
            <ShieldCheck className="size-4" /> No approval required
          </div>
        ) : (
          <div className="flex flex-wrap gap-1" data-testid="approval-chips">
            {routing.required.map((r) => (
              <Badge key={r.role} tone="warn" title={r.reasons.map((x) => x.text).join(" ")}>
                {APPROVER_LABEL[r.role]}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <Link href={`/proposals/${p.id}/edit?step=6`} className="block rounded-[6px] border border-line bg-surface px-3 py-2 hover:border-primary/40" data-testid="preflight-summary">
        <h3 className="mb-1 text-[13px] font-semibold text-ink-2">Preflight</h3>
        <div className="flex items-center gap-1.5 text-[14px]">
          {preflight.blocking === 0 ? <CheckCircle2 className="size-4 text-ok" /> : <AlertOctagon className="size-4 text-bad" />}
          <span>
            <strong>{preflight.passing}</strong> of {preflight.total} checks passing
          </span>
        </div>
        {preflight.warnings ? <div className="text-[12px] text-warn">{preflight.warnings} warning{preflight.warnings > 1 ? "s" : ""}</div> : null}
        {preflight.approvalBlocks ? <div className="text-[12px] text-ink-3">{preflight.approvalBlocks} cleared by approval</div> : null}
      </Link>
    </aside>
  );
}
