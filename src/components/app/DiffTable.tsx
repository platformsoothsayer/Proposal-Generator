"use client";
import { formatAmount } from "@/lib/engine/money";
import type { DiffRow } from "@/lib/diff";
import { cn } from "@/components/ui/cn";

export function DiffTable({ rows, testId }: { rows: DiffRow[]; testId?: string }) {
  if (rows.length === 0) return <p className="px-4 py-3 text-[14px] text-ink-3">No differences.</p>;
  return (
    <table className="w-full text-[13px]" data-testid={testId}>
      <thead>
        <tr className="border-b border-line bg-surface-2 text-left text-ink-3">
          <th className="px-3 py-1.5 font-medium">Group</th>
          <th className="px-3 py-1.5 font-medium">Field</th>
          <th className="px-3 py-1.5 font-medium">Old value</th>
          <th className="px-3 py-1.5 font-medium">New value</th>
          <th className="px-3 py-1.5 text-right font-medium">Money delta</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="border-b border-line" data-testid={`diff-${r.field}`}>
            <td className="px-3 py-1.5 text-ink-3">{r.group}</td>
            <td className="px-3 py-1.5 font-medium">{r.field}</td>
            <td className="px-3 py-1.5 text-ink-2 line-through decoration-ink-3/50">{r.from}</td>
            <td className="px-3 py-1.5">{r.to}</td>
            <td className={cn("tabular px-3 py-1.5 text-right", r.deltaFils && r.deltaFils < 0 ? "text-orange" : r.deltaFils ? "text-ok" : "text-ink-3")}>{r.deltaFils ? `${r.deltaFils > 0 ? "+" : ""}${formatAmount(r.deltaFils)}` : ""}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
