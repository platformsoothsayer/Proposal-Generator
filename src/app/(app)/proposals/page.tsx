"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { STATUSES, STATUS_LABEL } from "@/lib/engine/status";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { ProposalTable } from "@/components/app/ProposalTable";
import { useRows } from "@/components/app/rows";

export default function ProposalsPage() {
  const rows = useRows();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const filtered = rows.filter((r) => (status === "all" || r.status === status) && (!q || `${r.ref} ${r.customer} ${r.title}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <div>
      <PageHeader
        title="Proposals"
        description="Every proposal is versioned. Sent versions are read-only, and every change is in the audit log."
        actions={
          <Button asChild>
            <Link href="/proposals/new">
              <Plus /> New proposal
            </Link>
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap gap-2 border-b border-line px-4 py-3">
          <Input aria-label="Search proposals" placeholder="Search by reference, customer or opportunity" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-sm" />
          <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="max-w-52">
            <option value="all">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
          <span className="ml-auto self-center text-[13px] text-ink-3">{filtered.length} proposals</span>
        </div>
        <ProposalTable rows={filtered} testId="proposals-table" empty="No proposals match the filter." />
      </Card>
    </div>
  );
}
