"use client";
import Link from "next/link";
import { formatBp } from "@/lib/engine/money";
import { Badge } from "@/components/ui/badge";
import { Bhd, StatusBadge } from "./common";
import type { ProposalRow } from "./rows";

const FAMILY_LABEL = { DIA: "DIA", SDW: "SD-WAN", SIP: "SIP" } as const;

export function ProposalTable({ rows, empty, testId }: { rows: ProposalRow[]; empty?: React.ReactNode; testId?: string }) {
  if (rows.length === 0) return <div className="px-4 py-6 text-[14px] text-ink-3">{empty ?? "No proposals."}</div>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[14px]" data-testid={testId}>
        <thead>
          <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
            <th className="px-4 py-2 font-medium">Reference</th>
            <th className="px-3 py-2 font-medium">Customer</th>
            <th className="px-3 py-2 font-medium">Services</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Version</th>
            <th className="px-3 py-2 text-right font-medium">Discount</th>
            <th className="px-4 py-2 text-right font-medium">TCV excl. VAT</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.sample ? "border-b border-line text-ink-2" : "border-b border-line bg-accent-soft/40"}>
              <td className="px-4 py-2">
                <Link href={r.href} className="font-mono text-[13px] font-medium text-primary hover:underline">
                  {r.ref}
                </Link>
                <div className="mt-0.5 flex gap-1">
                  {r.sample ? <Badge tone="neutral">Sample data</Badge> : <Badge tone="accent">Live session</Badge>}
                  {r.origin === "intake" ? <Badge tone="primary">Intake</Badge> : null}
                  {r.origin === "showcase" ? <Badge tone="neutral">Scope example</Badge> : null}
                </div>
              </td>
              <td className="px-3 py-2">
                <div className="font-medium text-ink">{r.customer}</div>
                <div className="text-[13px] text-ink-3">{r.title}</div>
              </td>
              <td className="px-3 py-2">
                <div className="flex flex-wrap gap-1">
                  {r.services.map((f) => (
                    <Badge key={f}>{FAMILY_LABEL[f]}</Badge>
                  ))}
                </div>
              </td>
              <td className="px-3 py-2">
                <StatusBadge status={r.status} />
              </td>
              <td className="px-3 py-2 font-mono text-[13px]">{r.version}</td>
              <td className="tabular px-3 py-2 text-right">{r.discountBp !== null ? formatBp(r.discountBp) : ""}</td>
              <td className="px-4 py-2 text-right">{r.tcvExVat !== null ? <Bhd fils={r.tcvExVat} /> : <span className="text-ink-3">Not sealed</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
