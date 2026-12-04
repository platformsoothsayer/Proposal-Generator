"use client";
import { createContext, useCallback, useContext, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import type { Evaluation } from "@/lib/engine/evaluate";
import type { ProposalInput, Role } from "@/lib/engine/types";
import type { Proposal } from "@/lib/model";
import { evaluateProposal } from "@/lib/proposal-eval";
import { useStudio } from "@/lib/store";

export interface WizardCtx {
  p: Proposal;
  input: ProposalInput;
  ev: Evaluation;
  editable: boolean;
  role: Role;
  step: number;
  update: (next: ProposalInput, change?: { field: string; from: string; to: string }) => void;
  goTo: (step: number, focus?: { field?: string; siteId?: string | null }) => void;
}

const Ctx = createContext<WizardCtx | null>(null);

export function useWizard(): WizardCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useWizard outside WizardProvider");
  return c;
}

export function WizardProvider({ p, children }: { p: Proposal; children: React.ReactNode }) {
  const router = useRouter();
  const params = useSearchParams();
  const role = useStudio((s) => s.role);
  const updateDraft = useStudio((s) => s.updateDraft);
  const step = Math.min(7, Math.max(1, Number(params.get("step") ?? 1) || 1));
  const editable = p.status === "Draft" && role === "account-manager";
  const latest = p.versions[p.versions.length - 1];
  const input = p.status === "Draft" || !latest ? p.draft : latest.input;
  const ev = useMemo(() => evaluateProposal(p), [p]);
  const update = useCallback(
    (next: ProposalInput, change?: { field: string; from: string; to: string }) => {
      if (!editable) {
        toast.error(role !== "account-manager" ? "Only the Account Manager edits the configuration." : "This version is sealed. Create a new version to make changes.");
        return;
      }
      updateDraft(p.id, next, change);
    },
    [editable, p.id, role, updateDraft],
  );
  const goTo = useCallback(
    (s: number, focus?: { field?: string; siteId?: string | null }) => {
      const q = new URLSearchParams({ step: String(s) });
      if (focus?.field) q.set("focus", focus.field);
      if (focus?.siteId) q.set("site", focus.siteId);
      router.push(`/proposals/${p.id}/edit?${q.toString()}`);
    },
    [p.id, router],
  );
  const value = useMemo(() => ({ p, input, ev, editable, role, step, update, goTo }), [p, input, ev, editable, role, step, update, goTo]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Element id convention used by "Fix" links: f-<field> or f-<siteId>-<field>. */
export function fieldId(field: string, siteId?: string | null) {
  return siteId ? `f-${siteId}-${field}` : `f-${field}`;
}
