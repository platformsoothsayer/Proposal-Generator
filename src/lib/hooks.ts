"use client";
import { useEffect, useState } from "react";
import { currentApproval } from "./engine/approvals";
import type { ApproverRole, Role } from "./engine/types";
import type { Proposal } from "./model";
import { useStudio } from "./store";

/** Current time, refreshed on an interval. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function useProposal(id: string | undefined): Proposal | undefined {
  return useStudio((s) => s.proposals.find((p) => p.id === id));
}

export const APPROVER_ROLES: ApproverRole[] = ["service-delivery", "head-enterprise-sales", "cco", "commercial-finance"];
export function isApprover(role: Role): role is ApproverRole {
  return (APPROVER_ROLES as Role[]).includes(role);
}

/** Proposals whose current approval step belongs to the role. */
export function actionableFor(proposals: Proposal[], role: Role): Proposal[] {
  if (!isApprover(role)) return [];
  return proposals.filter((p) => {
    if (p.status !== "AwaitingApproval") return false;
    const latest = p.versions[p.versions.length - 1];
    return currentApproval(latest.approvals)?.role === role;
  });
}
