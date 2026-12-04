import seed from "../../data/seed-history.json";
import { addDays, todayIso } from "./dates";
import type { ProposalStatus } from "./engine/status";
import type { ApproverRole, DefectClass, Family } from "./engine/types";
import { refFor } from "./workflow";

interface RawHistory {
  id: string;
  seq: number;
  accountId: string;
  customer: string;
  title: string;
  services: Family[];
  status: ProposalStatus;
  createdDaysAgo: number;
  term: number;
  discountBp: number;
  netMrcFils: number;
  nrcFils: number;
  tcvExVatFils: number;
  approvals: ApproverRole[];
  approvalHours: number[];
  activeSeconds: number | null;
  firstPreflightBlocked: DefectClass[];
  templateVersion: string | null;
  sentDaysAgo: number | null;
  closedDaysAgo: number | null;
  lostReason: string | null;
  qaSampled: boolean;
  qaDefects: DefectClass[];
  versions: number;
  fingerprint: string | null;
}

export interface HistoryProposal extends RawHistory {
  ref: string;
  createdOn: string;
  sentOn: string | null;
  closedOn: string | null;
}

/** Sample history (labelled as such everywhere), materialized relative to today. */
export function sampleHistory(today: string = todayIso()): HistoryProposal[] {
  return (seed.proposals as unknown as RawHistory[]).map((h) => {
    const createdOn = addDays(today, -h.createdDaysAgo);
    return {
      ...h,
      ref: refFor(h.seq, Number(createdOn.slice(0, 4))),
      createdOn,
      sentOn: h.sentDaysAgo !== null ? addDays(today, -h.sentDaysAgo) : null,
      closedOn: h.closedDaysAgo !== null ? addDays(today, -h.closedDaysAgo) : null,
    };
  });
}

export const FIRST_LIVE_SEQ = 101 + (seed.proposals as unknown[]).length;
