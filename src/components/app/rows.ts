"use client";
import { useMemo } from "react";
import { account as getAccount, opportunity as getOpportunity } from "@/lib/crm/data";
import { sampleHistory } from "@/lib/history";
import type { ProposalStatus } from "@/lib/engine/status";
import type { Family } from "@/lib/engine/types";
import type { Proposal } from "@/lib/model";
import { useStudio } from "@/lib/store";

/** A row in proposal lists: live proposals and labelled sample history share one shape. */
export interface ProposalRow {
  id: string;
  ref: string;
  customer: string;
  title: string;
  status: ProposalStatus;
  version: string;
  tcvExVat: number | null;
  discountBp: number | null;
  createdAt: number;
  services: Family[];
  sample: boolean;
  origin: Proposal["origin"] | "sample";
  href: string;
}

export function familiesOf(p: Proposal): Family[] {
  const sites = (p.versions[p.versions.length - 1]?.input ?? p.draft).sites;
  return (["DIA", "SDW", "SIP"] as Family[]).filter((f) => sites.some((s) => (f === "DIA" ? s.dia : f === "SDW" ? s.sdwan : s.sip)));
}

export function liveRow(p: Proposal): ProposalRow {
  const latest = p.versions[p.versions.length - 1];
  const opp = getOpportunity(p.opportunityId);
  return {
    id: p.id,
    ref: p.ref,
    customer: getAccount(p.accountId)?.legalName ?? p.accountId,
    title: opp?.name ?? "",
    status: p.status,
    version: latest ? (p.status === "Draft" ? `${latest.version}+ draft` : latest.version) : "Draft",
    tcvExVat: latest?.snapshot.totals.tcvExVat ?? null,
    discountBp: (p.status === "Draft" ? p.draft : latest?.input ?? p.draft).discountBp,
    createdAt: p.createdAt,
    services: familiesOf(p),
    sample: false,
    origin: p.origin,
    href: `/proposals/${p.id}`,
  };
}

export function useRows(opts: { includeSample?: boolean } = {}): ProposalRow[] {
  const proposals = useStudio((s) => s.proposals);
  const includeSampleSetting = useStudio((s) => s.includeSample);
  const includeSample = opts.includeSample ?? includeSampleSetting;
  return useMemo(() => {
    const live = proposals.map(liveRow);
    if (!includeSample) return live;
    const sample: ProposalRow[] = sampleHistory().map((h) => ({
      id: h.id,
      ref: h.ref,
      customer: h.customer,
      title: h.title,
      status: h.status,
      version: h.versions === 2 ? "1.1" : "1.0",
      tcvExVat: h.tcvExVatFils,
      discountBp: h.discountBp,
      createdAt: Date.parse(`${h.createdOn}T09:00:00Z`),
      services: h.services,
      sample: true,
      origin: "sample",
      href: `/proposals/${h.id}`,
    }));
    return [...live, ...sample].sort((a, b) => Number(a.sample) - Number(b.sample) || b.createdAt - a.createdAt);
  }, [proposals, includeSample]);
}
